# syntax=docker/dockerfile:1.7
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
# Rewrites (/api/v1 -> API) are resolved at build time.
ARG API_INTERNAL_URL=http://backend:4000
ARG NEXT_PUBLIC_API_URL=
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npx next build

# PointWise Companion, for household members to download from their own server (/extension). Its source comes from the named
# build context "companion" (docker-compose.yml, .github/workflows/deploy.yml).
FROM deps AS companion-pack
COPY --from=companion . /companion
RUN cd /companion && SKIP_GEN=1 TSC=/app/node_modules/typescript/bin/tsc bash build.sh && node scripts/pack.mjs /downloads

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=companion-pack --chown=node:node /downloads ./public/downloads
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
