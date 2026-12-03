# syntax=docker/dockerfile:1

# ---------- Stage 1: build ----------
# Full dependencies (including dev tools like the Nest CLI, TypeScript and
# the Prisma CLI) to compile the app. Also used by the `migrate` service in
# docker-compose.yml, because `prisma migrate deploy` needs the Prisma CLI.
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Copy only what `npm ci` needs first. Docker caches this layer, so
# dependencies are reinstalled only when package*.json or the schema change.
# (npm ci runs the postinstall script `prisma generate`, which needs the schema.)
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# ---------- Stage 2: production dependencies ----------
# Same node_modules minus devDependencies, so the final image stays small.
FROM build AS prod-deps
RUN npm prune --omit=dev

# ---------- Stage 3: runtime ----------
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

# Do not run as root inside the container.
USER node

EXPOSE 3000

# Docker marks the container unhealthy if the API or database stops answering.
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/v1/health').then(r => r.json()).then(b => process.exit(b.status === 'ok' ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main"]
