import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  GoneException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'crypto';
import type { Request } from 'express';
import { CashbackCoreModule } from '../cashback/cashback.module';
import { CashbackService } from '../cashback/cashback.service';
import { AuthUser, CurrentUser, MemberSafe, Public } from '../common/decorators';
import { bearer, COMPANION_SCOPE, extensionUser, SELF_SERVICE_SCOPE, TOKEN_DAYS, withinReach, type ExtensionUser } from '../common/extension-token';
import { hashToken, PAT_PREFIX } from '../common/pat';
import { PrismaService } from '../common/prisma.service';
import { RecommendationsService } from '../recommendations/recommendations.service';

export { COMPANION_SCOPE };
const ACCEPTED_SCOPES = [COMPANION_SCOPE, 'offers:ingest', 'cards:ingest', 'loyalty:ingest'];
const MAX_TOKENS = 10;

export class CreateCompanionTokenDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() includeAutologin?: boolean;
}

export class SetupLinkDto {
  @ApiPropertyOptional({ description: 'the household member the browser is for: it then sees and changes only their cards, points and offers. Left out: the whole household' }) @IsOptional() @IsUUID() profileId?: string;
}
const SETUP_CODE = /^[A-Za-z0-9_-]{32}$/;
export class ClaimSetupDto {
  @ApiProperty() @IsString() @Matches(SETUP_CODE) code: string;
  @ApiPropertyOptional({ example: 'Chrome on Windows' }) @IsOptional() @IsString() @MaxLength(40) browser?: string;
}
/** a setup link works once, for this long */
const SETUP_DAYS = 7;

export function normalizeHost(raw: string): string {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/^www\./, '');
}

@Injectable()
export class CompanionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly recommendations: RecommendationsService,
    private readonly cashback: CashbackService,
  ) {}

  who(rawAuth: string | undefined): Promise<ExtensionUser | null> {
    return extensionUser(this.prisma, bearer(rawAuth), ACCEPTED_SCOPES);
  }

  async createToken(userId: string, dto: CreateCompanionTokenDto = {}, only: { profileId: string; selfService: boolean } | null = null) {
    const count = await this.prisma.personalAccessToken.count({
      where: { userId, revokedAt: null, scopes: { has: COMPANION_SCOPE }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    });
    if (count >= MAX_TOKENS) throw new BadRequestException(`${MAX_TOKENS} browsers are connected already, the most there can be. The household owner can disconnect one in Settings, Connections.`);
    const token = PAT_PREFIX + randomBytes(32).toString('base64url');
    const scopes = [
      'loyalty:ingest',
      'offers:ingest',
      'cards:ingest',
      COMPANION_SCOPE,
      ...(dto.includeAutologin ? ['loyalty:autologin'] : []),
      ...(only?.selfService ? [SELF_SERVICE_SCOPE] : []),
    ];
    const row = await this.prisma.personalAccessToken.create({
      data: {
        userId,
        name: (dto.name ?? 'PointWise Companion').slice(0, 60),
        prefix: token.slice(0, PAT_PREFIX.length + 6),
        tokenHash: hashToken(token),
        scopes,
        profileId: only?.profileId ?? null,
        expiresAt: new Date(Date.now() + TOKEN_DAYS * 86_400_000),
      },
    });
    return { id: row.id, name: row.name, token, scopes: row.scopes, expiresAt: row.expiresAt };
  }

  /**
   * A one-time link that connects a browser: whoever opens it installs the extension and clicks Connect, with no address or
   * token to type. For a member, the browser is limited to that member. The code is in the link's fragment, so it never
   * reaches a server log, and only its hash is stored.
   */
  async createSetup(userId: string, profileId: string | null, selfService = false, now = new Date()) {
    if (profileId && !(await this.prisma.profile.findFirst({ where: { id: profileId, userId }, select: { id: true } }))) throw new NotFoundException('Household member not found');
    await this.prisma.extensionSetup.deleteMany({ where: { userId, OR: [{ expiresAt: { lt: now } }, { profileId, usedAt: null }] } }); // a new link replaces the open one
    const code = randomBytes(24).toString('base64url');
    const expiresAt = new Date(now.getTime() + SETUP_DAYS * 86_400_000);
    await this.prisma.extensionSetup.create({ data: { userId, profileId, selfService, codeHash: hashToken(code), expiresAt } });
    return { path: `/extension#${code}`, expiresAt };
  }

  private async setup(code: string, now: Date) {
    if (!SETUP_CODE.test(code)) return null;
    const row = await this.prisma.extensionSetup.findUnique({ where: { codeHash: hashToken(code) }, include: { user: { select: { deletedAt: true } }, profile: { select: { nickname: true, canEdit: true } } } });
    if (!row || row.user.deletedAt || (row.selfService && !row.profile?.canEdit)) return null;
    return { row, state: row.usedAt ? ('USED' as const) : row.expiresAt < now ? ('EXPIRED' as const) : ('OPEN' as const) };
  }

  /** For the setup page: is the link good, and whose browser is it for. Nothing else. */
  async setupStatus(code: string, now = new Date()) {
    const s = await this.setup(code, now);
    return s ? { state: s.state, for: s.row.profile?.nickname ?? null } : { state: 'UNKNOWN' as const, for: null };
  }

  /** Exchanges the code for a token, once. */
  async claimSetup(dto: ClaimSetupDto, now = new Date()) {
    const s = await this.setup(dto.code, now);
    if (!s) throw new NotFoundException('This link is not valid. Ask for a new one.');
    if (s.state !== 'OPEN') throw new GoneException(s.state === 'USED' ? 'This link was used already. Ask for a new one.' : 'This link has expired. Ask for a new one.');
    const { row } = s;
    // two clicks at once: only one gets the token
    const taken = await this.prisma.extensionSetup.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: now } });
    if (!taken.count) throw new GoneException('This link was used already. Ask for a new one.');
    try {
      const name = [row.profile?.nickname, dto.browser?.trim() || 'Browser'].filter(Boolean).join(' · ');
      const t = await this.createToken(row.userId, { name }, row.profileId ? { profileId: row.profileId, selfService: row.selfService } : null);
      await this.prisma.auditLog.create({ data: { actorId: row.userId, action: 'extension.connected', entity: 'PersonalAccessToken', entityId: t.id } });
      return { token: t.token, memberId: row.profileId, for: row.profile?.nickname ?? null };
    } catch (e) {
      await this.prisma.extensionSetup.updateMany({ where: { id: row.id }, data: { usedAt: null } }); // not connected: the link stays good
      throw e;
    }
  }

  listTokens(userId: string) {
    return this.prisma.personalAccessToken.findMany({
      where: { userId, revokedAt: null, scopes: { has: COMPANION_SCOPE }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, expiresAt: true, createdAt: true, profile: { select: { id: true, nickname: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeToken(userId: string, id: string) {
    const r = await this.prisma.personalAccessToken.updateMany({
      where: { id, userId, revokedAt: null, scopes: { has: COMPANION_SCOPE } },
      data: { revokedAt: new Date() },
    });
    if (!r.count) throw new NotFoundException('Token not found');
  }

  /** Recommends Best Card, active Offers, Best Portal & Expected Total Stack Value for a merchant host. */
  async recommendForHost(who: ExtensionUser, rawHost: string, amountCents = 10_000) {
    const { userId } = who;
    const host = normalizeHost(rawHost);
    if (!host) return { matched: false, merchant: null };
    const candidates = [host, `www.${host}`];
    const parts = host.split('.');
    if (parts.length > 2) candidates.push(parts.slice(-2).join('.'));
    const merchant = await this.prisma.merchant.findFirst({
      where: { hosts: { hasSome: [...new Set(candidates)] } },
      select: { id: true, slug: true, name: true, hosts: true },
    });
    if (!merchant) return { matched: false, merchant: null };

    const amount = Number.isFinite(amountCents) && amountCents > 0 ? Math.min(amountCents, 10_000_000) : 10_000;
    const all = await this.recommendations.forMerchant(userId, merchant.id);
    // a member's own browser is advised about their own cards only
    let mine: Set<string> | null = null;
    if (who.profileId) {
      const primary = await withinReach(this.prisma, who, null);
      const cards = await this.prisma.walletCard.findMany({ where: { wallet: { userId }, OR: [{ profileId: who.profileId }, ...(primary ? [{ profileId: null }] : [])] }, select: { id: true } });
      mine = new Set(cards.map((c) => c.id));
    }
    const rec = mine ? { ...all, ranked: all.ranked.filter((r) => mine!.has(r.walletCardId)), offers: all.offers.filter((o) => mine!.has(o.walletCardId)) } : all;
    const best = rec.ranked[0] ?? null;
    const cb = await this.cashback.recommendFor(userId, merchant.slug, amount, best?.name ?? null).catch(() => null);
    const bestPortal = cb?.pick
      ? {
          site: cb.pick.site,
          name: cb.pick.name,
          label: cb.pick.label,
          expectedCents: cb.pick.expectedCents,
          portalClickPath: cb.boostBySite?.[cb.pick.site]?.path ?? null,
          boostShareBps: cb.boostBySite?.[cb.pick.site]?.boostShareBps ?? 0,
        }
      : null;

    const earnCents = best ? Math.round((amount * best.centsPerDollar) / 100) : 0;
    const activeOffers = rec.offers.map((o) => ({
      id: o.id,
      title: o.offer.title,
      cardName: o.walletCard.card.name,
      valueCents: o.offer.valueCents,
      endsAt: o.offer.endsAt,
      activated: o.activationStatus === 'ACTIVATED' || o.activationStatus === 'NOT_REQUIRED',
    }));
    const offerBestCents = activeOffers.reduce((m, o) => Math.max(m, o.valueCents), 0);
    const expectedStackCents = earnCents + offerBestCents + (bestPortal?.expectedCents ?? 0);

    return {
      matched: true,
      merchant,
      amountCents: amount,
      bestCard: best
        ? {
            walletCardId: best.walletCardId,
            cardName: best.name,
            centsPerDollar: best.centsPerDollar,
            rateLabel: `${best.multiplier}x · ${best.centsPerDollar.toFixed(1)}¢/$`,
            reason: best.reason,
            isPinned: best.pinned,
            estimatedEarnCents: earnCents,
          }
        : null,
      activeOffers,
      bestPortal,
      expectedStackCents,
      plannerPath: `/offers/plan?merchant=${encodeURIComponent(merchant.slug)}`,
    };
  }
}

@ApiTags('companion')
@Controller('companion')
export class CompanionController {
  constructor(private readonly svc: CompanionService) {}

  @ApiBearerAuth()
  @Get('tokens')
  tokens(@CurrentUser() u: AuthUser) {
    return this.svc.listTokens(u.sub);
  }

  @ApiBearerAuth()
  @Post('tokens')
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateCompanionTokenDto) {
    return this.svc.createToken(u.sub, dto);
  }

  @ApiBearerAuth()
  @Delete('tokens/:id')
  @HttpCode(204)
  revoke(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.revokeToken(u.sub, id);
  }

  /** The owner's link: for a household member's browser, or (no member) for one of their own. */
  @ApiBearerAuth()
  @Post('setup-links')
  setupLink(@CurrentUser() u: AuthUser, @Body() dto: SetupLinkDto) {
    return this.svc.createSetup(u.sub, dto.profileId ?? null);
  }

  /** A member with their own sign-in makes a link for their own browser, when the owner lets them edit their own things. */
  @ApiBearerAuth()
  @MemberSafe()
  @Post('my-setup-link')
  mySetupLink(@CurrentUser() u: AuthUser) {
    if (!u.member) throw new ForbiddenException('This is for household members who have their own sign-in');
    if (!u.member.canEdit) throw new ForbiddenException('The household owner has not allowed you to change your own cards and points');
    return this.svc.createSetup(u.member.ownerId, u.member.profileId, true);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @Post('setup/status')
  @HttpCode(200)
  setupStatus(@Body() dto: ClaimSetupDto) {
    return this.svc.setupStatus(dto.code);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('setup/claim')
  @HttpCode(200)
  claim(@Body() dto: ClaimSetupDto) {
    return this.svc.claimSetup(dto);
  }

  @Public()
  @Get('recommend')
  async recommend(
    @Req() req: Request,
    @Query('host') host: string,
    @Query('amountCents') amountCents?: string,
  ) {
    const who = await this.svc.who(req.headers.authorization);
    if (!who) throw new UnauthorizedException('A valid PointWise Companion token is required');
    if (!host) throw new BadRequestException('host query parameter is required');
    return this.svc.recommendForHost(who, host, amountCents ? Number(amountCents) : 10_000);
  }
}

@Module({
  imports: [CashbackCoreModule],
  controllers: [CompanionController],
  providers: [CompanionService],
  exports: [CompanionService],
})
export class CompanionModule {}
