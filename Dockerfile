# ──────────────────────────────────────────────────────────────────
# ProjectOS — Production Dockerfile (multi-stage)
#
# Stages:
#   1. deps     — install production dependencies
#   2. builder  — build Next.js (standalone output)
#   3. runner   — minimal runtime image
#
# Build:   docker build -t projectos:latest .
# Run:     docker run -p 3000:3000 --env-file .env.production projectos:latest
# ──────────────────────────────────────────────────────────────────

# ── Stage 1: Dependencies ────────────────────────────────────────
FROM node:26-alpine AS deps

WORKDIR /app

# Install libc6-compat for Alpine (needed by some native modules)
RUN apk add --no-cache libc6-compat

# Copy package manifests
COPY package.json package-lock.json ./

# Install all dependencies (including devDeps for build)
RUN npm ci

# ── Stage 2: Builder ─────────────────────────────────────────────
FROM node:26-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js standalone output (produces minimal .next/standalone)
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ── Stage 3: Runner ──────────────────────────────────────────────
FROM node:26-alpine AS runner

WORKDIR /app

# Security: run as non-root
RUN addgroup --system --gid 1001 projectos && \
    adduser --system --uid 1001 --ingroup projectos projectos

# Environment
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Copy built assets
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Copy migration files for db:migrate at startup
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/scripts ./scripts

# Set ownership
RUN chown -R projectos:projectos /app

USER projectos

EXPOSE 3000

# Health check — uses the built-in /api/health endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
