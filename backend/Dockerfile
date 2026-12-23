# ── Stage 1: Dependencies + Build ────────────────────────────────────────────
FROM node:22-alpine3.24 AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY . .
RUN npm run build
# Verify critical compiled files exist — fail fast if the TypeScript build missed them
RUN test -f dist/lib/showroomDoctor.js || (echo "ERROR: dist/lib/showroomDoctor.js missing after build" && exit 1)
RUN test -f dist/lib/telemetry.js      || (echo "ERROR: dist/lib/telemetry.js missing after build" && exit 1)

# ── Stage 2: Production image ─────────────────────────────────────────────────
FROM node:22-alpine3.24 AS runner
WORKDIR /app

# Security: run as non-root
RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 expressjs

# Alpine's security updates since the base image was made, then
# pg_dump for the backup script. Pinned to the database's major version (17), which
# restore-drill.yml also uses: plain `postgresql-client` follows the newest release.
# Alpine 3.25 has no version 17, hence the Alpine version in the base image.
RUN apk upgrade --no-cache && apk add --no-cache postgresql17-client

# Copy compiled JS from build stage
# Plain JS helpers in db/ first, then the compiled output on top, so a compiled
# .ts module always wins over an older .js file of the same name.
COPY --from=builder /app/db/*.js /app/db/*.cjs ./dist/db/
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package.json ./dist/package.json
COPY --from=builder /app/certs ./certs
# Password blocklist read by lib/passwordPolicy.ts (dist/lib -> dist/data) (audit F-017)
COPY --from=builder /app/data ./dist/data

# Copy JS migration scripts and seed (not compiled by tsc)
COPY --from=builder /app/db ./db
# The plain-JS server scripts in dist/scripts expect ../db/poolJsShim.cjs relative to dist/scripts/
COPY --from=builder /app/db/poolJsShim.cjs ./dist/db/poolJsShim.cjs

# Copy JS scheduler scripts into dist so require('./scripts/...') resolves
COPY --from=builder /app/scripts ./dist/scripts
# tsc only emits .ts files; copy plain .js modules that compiled code requires.
COPY --from=builder /app/lib/*.js ./dist/lib/
# Fail the build (not production start-up) if any relative require is missing.
RUN node dist/scripts/check-dist-requires.cjs dist

# Create uploads directory with correct ownership BEFORE switching user
RUN mkdir -p /app/uploads && chown -R expressjs:nodejs /app/uploads
RUN mkdir -p /app/dist/uploads && chown -R expressjs:nodejs /app/dist/uploads
RUN mkdir -p /app/backups && chown -R expressjs:nodejs /app/backups

USER expressjs

EXPOSE 10000
# The commit this image was built from, shown as `commit` on /health so the
# deploy workflow can confirm Render runs the commit it deployed. Render passes
# RENDER_GIT_COMMIT as a build argument; it also sets it at run time, which
# lib/health.ts reads first. Empty (and so ignored) in a local build.
ARG RENDER_GIT_COMMIT=""
ENV GIT_COMMIT=$RENDER_GIT_COMMIT
ENV NODE_ENV=production
ENV PORT=10000
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:10000/health || exit 1

CMD ["node", "dist/index.js"]

# ── Stage 3: What Render deploys (the last stage is the default target) ───────
# The server only runs `node`. npm, npx, corepack and yarn come with the base image
# and bring their own libraries with known vulnerabilities, so they are removed here
# (found by the image scan, .github/workflows/security-scans.yml). Local development
# needs npm: docker-compose.yml stops at the `runner` stage.
FROM runner AS production
USER root
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
 && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER expressjs
