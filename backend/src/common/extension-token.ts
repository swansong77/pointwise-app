/**
 * Who a browser extension's token speaks for. A token made for one household member (`profileId`) reads and writes only
 * that member's cards, points and offers; one without is the account owner's and covers the household. Every endpoint an
 * extension uses resolves its token here. Everything else (MCP, older helpers) refuses a member's token.
 */
import { ForbiddenException } from '@nestjs/common';
import { hashToken, PAT_PREFIX } from './pat';
import { PrismaService } from './prisma.service';

export const COMPANION_SCOPE = 'companion:recommend';
/** made by the member from their own sign-in: works only while the owner lets them edit their own cards and points */
export const SELF_SERVICE_SCOPE = 'member:self';
const DAY = 86_400_000;
export const TOKEN_DAYS = 90;

export interface ExtensionUser {
  userId: string;
  /** the one member this token is for; null = the whole household */
  profileId: string | null;
}

export const bearer = (auth: string | undefined): string | undefined => (auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined);

export async function extensionUser(prisma: PrismaService, token: string | undefined, scopes: string | string[], now = new Date()): Promise<ExtensionUser | null> {
  if (!token || !token.startsWith(PAT_PREFIX) || token.length > 200) return null;
  const row = await prisma.personalAccessToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { deletedAt: true } }, profile: { select: { userId: true, canEdit: true } } } });
  if (!row || row.revokedAt || (row.expiresAt && row.expiresAt < now) || row.user.deletedAt) return null;
  if (!(Array.isArray(scopes) ? scopes : [scopes]).some((s) => row.scopes.includes(s))) return null;
  if (row.profileId && row.profile?.userId !== row.userId) return null;
  if (row.scopes.includes(SELF_SERVICE_SCOPE) && !row.profile?.canEdit) return null;
  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > 60_000) {
    // a browser in use stays connected: Companion's 90 days start again with use
    const renew = row.scopes.includes(COMPANION_SCOPE) && row.expiresAt && row.expiresAt.getTime() - now.getTime() < (TOKEN_DAYS - 7) * DAY;
    await prisma.personalAccessToken.update({ where: { id: row.id }, data: { lastUsedAt: now, ...(renew ? { expiresAt: new Date(now.getTime() + TOKEN_DAYS * DAY) } : {}) } }).catch(() => undefined);
  }
  return { userId: row.userId, profileId: row.profileId };
}

/** The member a request is about: the token's own member, whoever it names. Naming another one is refused. */
export function ownMember(who: ExtensionUser, asked?: string | null): string | undefined {
  if (!who.profileId) return asked ?? undefined;
  if (asked && asked !== who.profileId) throw new ForbiddenException('This browser is connected for another household member.');
  return who.profileId;
}

/** True when something held by `profileId` (null: the primary member's) is within the token's reach. */
export async function withinReach(prisma: PrismaService, who: ExtensionUser, profileId: string | null): Promise<boolean> {
  if (!who.profileId || profileId === who.profileId) return true;
  if (profileId) return false;
  return !!(await prisma.profile.findFirst({ where: { id: who.profileId, userId: who.userId, isPrimary: true }, select: { id: true } }));
}
