# One file for every image, so they share the installed and compiled layers.
#   docker build -f infrastructure/docker/Dockerfile --target api .
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/configuration/package.json packages/configuration/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
COPY packages/storage/package.json packages/storage/
COPY packages/ui/package.json packages/ui/
COPY database/package.json database/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx tsc -b

FROM build AS server-files
RUN npm prune --omit=dev --no-audit --no-fund

FROM build AS web-build
# Next.js fixes the address of the API when it builds.
ARG API_URL=http://api:4000
ENV API_URL=$API_URL BUILD_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @traceproduct/web

FROM node:24-bookworm-slim AS server
WORKDIR /app
ENV NODE_ENV=production
COPY --from=server-files --chown=node:node /app ./
USER node

FROM server AS api
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s CMD ["node", "-e", "fetch('http://127.0.0.1:4000/api/v1/health/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/api/dist/main.js"]

FROM server AS worker
CMD ["node", "apps/worker/dist/main.js"]

# Runs once for each release, before the new API starts.
FROM server AS migrate
CMD ["node", "database/dist/src/cli/migrate.js"]

FROM node:24-bookworm-slim AS web
WORKDIR /app
# The public passport page also reads the address while it runs.
ARG API_URL=http://api:4000
ENV API_URL=$API_URL
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/apps/web/.next/static apps/web/.next/static
COPY --from=web-build --chown=node:node /app/apps/web/public apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
