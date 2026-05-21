# 12 — Deployment (Docker Compose + Production)

## Deployment Targets

### Tier 1: Local development
- **OS:** Anything with Docker
- **Cost:** Free
- **Use case:** Solo dev testing

### Tier 2: Self-hosted (VPS)
- **OS:** Ubuntu 22.04+ / Debian 12+
- **Specs:** 2 vCPU, 4GB RAM, 40GB SSD
- **Cost:** $5-20/month (Hetzner, DigitalOcean, Linode)
- **Use case:** Solo founder, small team (1-5)

### Tier 3: Production (Team)
- **Specs:** 4 vCPU, 16GB RAM, 200GB SSD
- **Add:** Managed Postgres, separate Redis, CDN
- **Cost:** $50-150/month
- **Use case:** Team 5-20

### Tier 4: Hosted SaaS (Future)
- **Architecture:** Kubernetes + managed services
- **Cost:** $500+/month
- **Use case:** Multi-tenant hosted product

---

## Docker Compose (Tier 1-3)

### `docker-compose.yml`

```yaml
version: '3.9'

services:
  # Database
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-projectos}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB:-projectos}
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./docker/postgres/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    ports:
      - "127.0.0.1:5432:5432"  # localhost only
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 2G

  # Cache + Pub/Sub
  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    ports:
      - "127.0.0.1:6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 512M

  # Main Next.js app
  app:
    build:
      context: .
      dockerfile: Dockerfile
      target: runner
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER:-projectos}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-projectos}
      REDIS_URL: redis://redis:6379
      NEXTAUTH_URL: ${NEXTAUTH_URL}
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET}
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
      ENCRYPTION_KEY: ${ENCRYPTION_KEY}
      ALLOWED_PROJECT_ROOTS: ${ALLOWED_PROJECT_ROOTS:-/data/projects}
    volumes:
      # Mount user's project folders read-write
      - ${PROJECTS_ROOT:-/data/projects}:/data/projects
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    ports:
      - "127.0.0.1:3000:3000"  # behind reverse proxy
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 1G

  # File watcher + agent runner (separate worker process)
  worker:
    build:
      context: .
      dockerfile: Dockerfile
      target: runner
    restart: unless-stopped
    command: ["node", "dist/worker/index.js"]
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER:-projectos}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-projectos}
      REDIS_URL: redis://redis:6379
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
      ALLOWED_PROJECT_ROOTS: ${ALLOWED_PROJECT_ROOTS:-/data/projects}
    volumes:
      - ${PROJECTS_ROOT:-/data/projects}:/data/projects
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 1G

  # Reverse proxy with auto-HTTPS
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - app

volumes:
  postgres-data:
  redis-data:
  caddy-data:
  caddy-config:
```

### `.env.production`

```bash
# REQUIRED
POSTGRES_PASSWORD=<strong-password-32-chars>
NEXTAUTH_URL=https://projectos.yourdomain.com
NEXTAUTH_SECRET=<openssl rand -base64 32>
ANTHROPIC_API_KEY=sk-ant-api03-...
ENCRYPTION_KEY=<openssl rand -hex 32>
PROJECTS_ROOT=/home/khoah/projects  # path on host

# OPTIONAL
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SENTRY_DSN=
```

---

## Dockerfile (Multi-stage)

```dockerfile
# Dockerfile
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat git

# Stage 1: dependencies
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Stage 2: builder
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Stage 3: runner
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy build output
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/worker ./worker

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
```

---

## Caddyfile

```caddyfile
# docker/caddy/Caddyfile
projectos.yourdomain.com {
  reverse_proxy app:3000 {
    health_uri /api/health
    health_interval 30s
  }

  # Security headers
  header {
    Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    X-Frame-Options "DENY"
    X-Content-Type-Options "nosniff"
    Referrer-Policy "strict-origin-when-cross-origin"
    Permissions-Policy "geolocation=(), microphone=(), camera=()"
  }

  # SSE support (no buffering, no timeout)
  @sse {
    path /api/sse/*
  }
  reverse_proxy @sse app:3000 {
    flush_interval -1
    transport http {
      response_header_timeout 60s
      read_timeout 0
    }
  }

  # Static assets caching
  @static {
    path /_next/static/* /images/* *.ico *.css *.js
  }
  header @static Cache-Control "public, max-age=31536000, immutable"

  encode gzip zstd

  log {
    output file /var/log/caddy/access.log
    format json
  }
}
```

---

## Deployment Steps

### Initial Setup (Tier 2 VPS)

```bash
# 1. Provision VPS (e.g., Hetzner CX21)
# Ubuntu 22.04, 2 vCPU, 4GB RAM, 40GB

# 2. SSH in as root, create deploy user
adduser deploy
usermod -aG sudo deploy
# Setup SSH key for deploy user

# 3. Install Docker + Docker Compose
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy

# 4. Clone repo (as deploy user)
ssh deploy@your-server
git clone https://github.com/yourusername/projectos.git
cd projectos

# 5. Setup env
cp .env.example .env.production
nano .env.production  # fill in secrets

# 6. Configure DNS
# A record: projectos.yourdomain.com → your-server-ip

# 7. Create projects directory
mkdir -p /home/deploy/projects

# 8. First boot
docker compose --env-file .env.production up -d

# 9. Initialize DB
docker compose exec app npm run db:migrate
docker compose exec app npm run db:seed  # creates first admin user

# 10. Verify
curl -I https://projectos.yourdomain.com
docker compose logs -f
```

### Updates

```bash
cd projectos
git pull origin main
docker compose --env-file .env.production build app worker
docker compose --env-file .env.production up -d app worker
docker compose exec app npm run db:migrate
```

### Zero-downtime updates (Tier 3)

```bash
# Use docker compose with rolling restart
docker compose --env-file .env.production up -d --no-deps --build --scale app=2 app
sleep 30  # wait for new instance healthy
docker compose --env-file .env.production up -d --no-deps --scale app=1 app
```

---

## Monitoring

### Health Endpoint

```typescript
// src/app/api/health/route.ts
import { db } from '@/lib/db';
import { redis } from '@/lib/redis';
import { sql } from 'drizzle-orm';

export async function GET() {
  const checks = {
    db: false,
    redis: false,
    diskSpace: false,
    fileWatchers: 0,
  };

  try {
    await db.execute(sql`SELECT 1`);
    checks.db = true;
  } catch {}

  try {
    await redis.ping();
    checks.redis = true;
  } catch {}

  try {
    const stat = await fs.statfs('/data/projects');
    const freeGb = (stat.bavail * stat.bsize) / 1024 / 1024 / 1024;
    checks.diskSpace = freeGb > 1;  // at least 1GB free
  } catch {}

  checks.fileWatchers = getActiveWatcherCount();

  const healthy = checks.db && checks.redis && checks.diskSpace;

  return Response.json(checks, {
    status: healthy ? 200 : 503,
  });
}
```

### Prometheus Metrics (optional)

```typescript
// src/app/api/metrics/route.ts
import { register } from 'prom-client';

export async function GET() {
  const metrics = await register.metrics();
  return new Response(metrics, {
    headers: { 'Content-Type': register.contentType },
  });
}
```

Add Prometheus + Grafana to docker-compose if needed.

### Sentry Error Tracking

```typescript
// src/lib/sentry.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
});
```

---

## Backup & Restore

### Automated Backups

```bash
# /etc/cron.d/projectos-backup
0 2 * * * deploy /home/deploy/projectos/scripts/backup.sh
```

```bash
#!/bin/bash
# scripts/backup.sh
set -e

BACKUP_DIR="/home/deploy/backups"
DATE=$(date +%Y%m%d-%H%M%S)
mkdir -p $BACKUP_DIR

# Database
docker compose --env-file .env.production exec -T postgres \
  pg_dump -Fc -U projectos projectos > $BACKUP_DIR/db-$DATE.dump

# Encrypt
gpg --batch --yes --encrypt --recipient backup@yourdomain.com \
  $BACKUP_DIR/db-$DATE.dump

# Upload to remote (e.g., Backblaze B2)
rclone copy $BACKUP_DIR/db-$DATE.dump.gpg b2:projectos-backups/

# Project folders (rsync to remote)
rsync -avz --delete /home/deploy/projects/ deploy@backup-server:/backups/projects/

# Cleanup local
find $BACKUP_DIR -name 'db-*.dump*' -mtime +7 -delete

# Notify on failure
if [ $? -ne 0 ]; then
  curl -X POST https://api.pushover.net/1/messages.json \
    -d "token=$PUSHOVER_TOKEN" \
    -d "user=$PUSHOVER_USER" \
    -d "message=ProjectOS backup failed"
fi
```

### Restore

```bash
# Stop services
docker compose down

# Restore database
docker compose up -d postgres
sleep 10
gpg --decrypt db-20260521.dump.gpg | \
  docker compose exec -T postgres pg_restore -U projectos -d projectos

# Restart everything
docker compose up -d
```

---

## Scaling Strategy

### Vertical (single server)

```
Tier 1 → Tier 2: increase RAM, vCPU
Postgres: increase shared_buffers, work_mem
Redis: increase maxmemory
Next.js: NODE_OPTIONS=--max-old-space-size=2048
```

### Horizontal (multi-server)

```
1. Move Postgres to managed service (e.g., DigitalOcean Postgres)
2. Move Redis to managed service (e.g., Upstash)
3. Scale Next.js app: docker-compose scale app=3
4. Add load balancer in front (Caddy supports it)
5. Use S3 for file attachments (not local disk)
6. Use sticky sessions for SSE (or migrate to WebSocket)
```

### Database

```sql
-- Optimize for production
-- postgresql.conf
shared_buffers = 1GB              # 25% of RAM
effective_cache_size = 3GB        # 75% of RAM
work_mem = 32MB
maintenance_work_mem = 256MB
random_page_cost = 1.1            # SSD
effective_io_concurrency = 200
max_connections = 100             # use PgBouncer if more needed
```

---

## Cost Estimates

### Tier 2 Self-Host (Solo)

| Item | Provider | Cost/month |
|------|----------|-----------|
| VPS (Hetzner CX21) | Hetzner | €5 |
| Domain | Namecheap | $1 |
| Backups storage (B2) | Backblaze | $1 |
| Anthropic API | Anthropic | $30-100 |
| **Total** | | **~$40-110** |

### Tier 3 Production (Team of 5)

| Item | Provider | Cost/month |
|------|----------|-----------|
| VPS (Hetzner CCX23) | Hetzner | €30 |
| Managed Postgres | DigitalOcean | $25 |
| Object storage | B2 | $5 |
| Sentry | Sentry | $26 |
| Anthropic API | Anthropic | $150-500 |
| **Total** | | **~$240-590** |

### Tier 4 Hosted SaaS (1000 users)

| Item | Cost/month |
|------|-----------|
| Kubernetes cluster | $400 |
| Managed Postgres (HA) | $200 |
| Redis Enterprise | $100 |
| Object storage | $50 |
| CDN | $50 |
| Monitoring stack | $200 |
| Anthropic API | $2000+ |
| **Total** | **~$3000+** |

---

## Troubleshooting

### Common Issues

```
Issue: "Database connection refused"
→ Check: docker compose ps postgres
→ Check: env DATABASE_URL uses container name 'postgres', not localhost

Issue: "File watcher not detecting changes"
→ Check: PROJECTS_ROOT is correctly mounted in docker-compose
→ Check: chokidar polling enabled if on network FS (NFS/SMB)
→ Try: usePolling: true in chokidar config

Issue: "SSE connections dropping"
→ Check: reverse proxy has SSE config (Caddy: flush_interval -1)
→ Check: no idle timeout on proxy (max 60s default)
→ Try: heartbeat every 30s

Issue: "Anthropic 429 rate limit"
→ Reduce concurrent agent calls
→ Implement exponential backoff
→ Upgrade API tier

Issue: "Out of memory" on Next.js
→ Increase Docker memory limit
→ Add NODE_OPTIONS=--max-old-space-size=2048
```

---

## CI/CD (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Build & Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm test

  build-and-push:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          push: true
          tags: ghcr.io/${{ github.repository }}:latest

  deploy:
    runs-on: ubuntu-latest
    needs: build-and-push
    steps:
      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.SERVER_HOST }}
          username: deploy
          key: ${{ secrets.SSH_PRIVATE_KEY }}
          script: |
            cd projectos
            git pull
            docker compose pull
            docker compose up -d
            docker compose exec -T app npm run db:migrate
```
