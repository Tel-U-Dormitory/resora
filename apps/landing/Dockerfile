FROM node:24-slim AS builder
WORKDIR /app
RUN corepack enable

# Docker context excludes env values, private files, local agent data and caches.
# Landing needs no backend credentials or CMS connection during the build.
COPY . .
RUN --mount=type=cache,id=resora-pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter landing exec next build
RUN find apps/landing/.next/standalone -type f -name '.env*' ! -name '.env.schema' -delete

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3002
ENV PUBLIC_CONTENT_FIXTURES=0

COPY --from=builder --chown=node:node /app/apps/landing/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/landing/.next/static ./apps/landing/.next/static
COPY --from=builder --chown=node:node /app/apps/landing/public ./apps/landing/public
COPY --from=builder --chown=node:node /app/apps/landing/.env.schema ./apps/landing/.env.schema

USER node
WORKDIR /app/apps/landing
EXPOSE 3002
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 CMD node -e "fetch('http://127.0.0.1:3002/healthz',{signal:AbortSignal.timeout(2000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
