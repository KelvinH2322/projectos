# 11 — Authentication & Security

## Authentication Strategy

### Phase 1: Single-User Self-Host (MVP)

Single founder = single account. Minimal auth complexity.

- **Strategy:** Credentials provider (email + password)
- **Storage:** bcrypt hash in `users.password_hash`
- **Session:** JWT in httpOnly cookie, 30-day rolling expiry
- **2FA:** Optional TOTP (via `otplib`)

### Phase 2: Team Mode

Multi-user, role-based access:

- **OAuth providers:** GitHub, Google
- **Magic link** for password-less
- **SSO:** OIDC + SAML (Enterprise tier later)

---

## NextAuth v5 Setup

```typescript
// src/lib/auth/config.ts
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import GitHub from 'next-auth/providers/github';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: DrizzleAdapter(db),
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,  // 30 days
    updateAge: 24 * 60 * 60,    // 1 day
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await db.query.users.findFirst({
          where: eq(users.email, parsed.data.email),
        });
        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    // Phase 2: enable when team mode
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.userId) {
        session.user.id = token.userId as string;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/auth/error',
  },
});
```

---

## Role-Based Access Control (RBAC)

### Roles

| Role | Capabilities |
|------|--------------|
| **admin** | All actions in workspace; manage members; billing |
| **member** | All project actions; cannot manage workspace |
| **viewer** | Read-only access to all projects |

### Permission Matrix

| Action | admin | member | viewer |
|--------|-------|--------|--------|
| Create project | ✅ | ✅ | ❌ |
| Delete project | ✅ | ❌ | ❌ |
| Archive project | ✅ | ✅ | ❌ |
| Edit any document | ✅ | ✅ | ❌ |
| Approve ADR | ✅ | ✅ | ❌ |
| Invoke agent | ✅ | ✅ | ❌ |
| View all data | ✅ | ✅ | ✅ |
| Manage members | ✅ | ❌ | ❌ |
| Manage billing | ✅ | ❌ | ❌ |
| Edit own messages | ✅ | ✅ | ✅ |
| Delete own messages | ✅ | ✅ | ✅ |
| Delete others' messages | ✅ | ❌ | ❌ |

### Implementation

```typescript
// src/server/api/middleware/permissions.ts
import { TRPCError } from '@trpc/server';

export const requireWorkspaceRole = (minRole: 'admin' | 'member' | 'viewer') =>
  middleware(async ({ ctx, next, input }) => {
    const workspaceId = extractWorkspaceId(input);

    const membership = await ctx.db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, ctx.session.user.id),
      ),
    });

    if (!membership) throw new TRPCError({ code: 'FORBIDDEN' });

    const roleHierarchy = { viewer: 0, member: 1, admin: 2 };
    if (roleHierarchy[membership.role] < roleHierarchy[minRole]) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: `Requires ${minRole} role`,
      });
    }

    return next({ ctx: { ...ctx, membership } });
  });

// Usage in router
export const projectsRouter = router({
  delete: protectedProcedure
    .use(requireWorkspaceRole('admin'))
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => { /* ... */ }),

  archive: protectedProcedure
    .use(requireWorkspaceRole('member'))
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => { /* ... */ }),
});
```

---

## Row-Level Security (Postgres RLS)

For hosted SaaS, enable RLS for defense-in-depth:

```sql
-- Enable RLS on all tenant tables
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE risks ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_invocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE council_sessions ENABLE ROW LEVEL SECURITY;

-- Helper: set in session before queries
-- Done in Drizzle middleware:
-- await db.execute(sql`SET LOCAL app.current_user_id = ${userId}`);

-- Policy: user can only see projects in their workspaces
CREATE POLICY projects_isolation ON projects
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = current_setting('app.current_user_id', true)::uuid
    )
  );

-- Same pattern for all tenant tables
CREATE POLICY channels_via_project ON channels
  USING (project_id IN (SELECT id FROM projects));  -- transitively isolated

CREATE POLICY messages_via_channel ON messages
  USING (channel_id IN (SELECT id FROM channels));

-- ... etc
```

Drizzle integration:

```typescript
// src/lib/db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL!);

export const db = drizzle(sql);

// Wrap queries to set user context
export async function dbForUser<T>(
  userId: string,
  fn: (db: typeof rawDb) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL app.current_user_id = ${userId}`);
    return fn(tx);
  });
}

// Usage in tRPC context
export const createContext = async ({ req }) => {
  const session = await auth();
  if (!session) return { db: db, session: null };

  return {
    db: createUserScopedDb(session.user.id),
    session,
  };
};
```

---

## Secret Management

### Environment Variables

```bash
# .env (NEVER commit)
# Required
DATABASE_URL=postgresql://user:pass@localhost:5432/projectos
REDIS_URL=redis://localhost:6379
NEXTAUTH_SECRET=<openssl rand -base64 32>
NEXTAUTH_URL=https://projectos.yourdomain.com
ANTHROPIC_API_KEY=sk-ant-api03-...

# Optional
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
SMTP_HOST=
SMTP_USER=
SMTP_PASS=
SENTRY_DSN=
ENCRYPTION_KEY=<openssl rand -hex 32>  # for encrypting integration tokens
```

### Application-Level Encryption

For sensitive data stored in DB (integration tokens, etc.):

```typescript
// src/lib/crypto/encrypt.ts
import crypto from 'crypto';

const ALGO = 'aes-256-gcm';
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex');

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decrypt(ciphertext: string): string {
  const data = Buffer.from(ciphertext, 'base64');
  const iv = data.slice(0, 12);
  const tag = data.slice(12, 28);
  const encrypted = data.slice(28);
  const decipher = crypto.createDecipheriv(ALGO, KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
```

---

## Audit Log

Every mutation logged for compliance:

```typescript
// src/lib/audit/log.ts
export async function audit(params: {
  userId: string;
  action: string;        // 'project.create', 'decision.approve'
  resourceType: string;
  resourceId: string;
  metadata?: any;
  ipAddress?: string;
  userAgent?: string;
}) {
  await db.insert(auditLogs).values({
    ...params,
    timestamp: new Date(),
  });
}

// Audit table
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  metadata: jsonb('metadata'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});

// Auto-audit middleware
export const auditedMutation = protectedProcedure.use(async ({ ctx, next, type, path }) => {
  if (type !== 'mutation') return next();

  const start = Date.now();
  const result = await next();

  await audit({
    userId: ctx.session.user.id,
    action: path,  // 'projects.create'
    resourceType: path.split('.')[0],
    resourceId: result.data?.id,
    metadata: { duration: Date.now() - start },
    ipAddress: ctx.req.headers.get('x-forwarded-for'),
    userAgent: ctx.req.headers.get('user-agent'),
  });

  return result;
});
```

Retention: 90 days hot, then archive to cold storage (S3 + Glacier).

---

## Rate Limiting

```typescript
// src/lib/rate-limit/index.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redis = new Redis({ url: process.env.REDIS_URL! });

// Different limits for different operations
export const limits = {
  // General API: 100 req/10s per user
  api: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '10 s'),
  }),
  // Agent calls: 20/min per user (expensive)
  agent: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, '60 s'),
  }),
  // Auth attempts: 5/min per IP
  auth: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '60 s'),
  }),
  // File uploads: 10/hour per user
  upload: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '1 h'),
  }),
};
```

---

## HTTPS & Security Headers

### Caddy Auto-HTTPS

```caddyfile
# Caddyfile
projectos.yourdomain.com {
  reverse_proxy app:3000

  header {
    # Security headers
    Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    X-Frame-Options "DENY"
    X-Content-Type-Options "nosniff"
    Referrer-Policy "strict-origin-when-cross-origin"
    Permissions-Policy "geolocation=(), microphone=(), camera=()"

    # CSP
    Content-Security-Policy "
      default-src 'self';
      script-src 'self' 'unsafe-inline' 'unsafe-eval';
      style-src 'self' 'unsafe-inline';
      img-src 'self' data: https:;
      connect-src 'self' https://api.anthropic.com;
      frame-ancestors 'none';
    "
  }
}
```

### Next.js Middleware

```typescript
// src/middleware.ts
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/config';

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const isPublicPath = req.nextUrl.pathname.startsWith('/login')
    || req.nextUrl.pathname.startsWith('/api/auth')
    || req.nextUrl.pathname === '/';

  if (!isLoggedIn && !isPublicPath) {
    const callbackUrl = encodeURIComponent(req.nextUrl.pathname);
    return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, req.url));
  }

  // Add security headers
  const response = NextResponse.next();
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

---

## File System Access Security

**Critical:** Server reads/writes user's filesystem. Must be bulletproof.

```typescript
// src/lib/fs/safe.ts
import path from 'path';
import fs from 'fs/promises';

const ALLOWED_ROOTS = process.env.ALLOWED_PROJECT_ROOTS?.split(',') ?? [
  '/home',
  '/Users',
  'C:\\Users',
];

const BLOCKED_PATTERNS = [
  /\/etc\//,
  /\/sys\//,
  /\/proc\//,
  /\/dev\//,
  /\/root\//,
  /\\Windows\\/,
  /\\Program Files/,
  /\.ssh\//,
  /\.gnupg\//,
  /\.aws\//,
];

export function validatePath(folderPath: string, relativePath: string): string {
  // Resolve to absolute
  const absolute = path.resolve(folderPath, relativePath);

  // Check it's within project folder
  const projectAbsolute = path.resolve(folderPath);
  if (!absolute.startsWith(projectAbsolute + path.sep)) {
    throw new Error(`Path escapes project folder: ${relativePath}`);
  }

  // Check it's within allowed roots
  const isAllowed = ALLOWED_ROOTS.some(root =>
    absolute.startsWith(path.resolve(root))
  );
  if (!isAllowed) {
    throw new Error(`Path outside allowed roots: ${absolute}`);
  }

  // Check against blocked patterns
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(absolute)) {
      throw new Error(`Blocked path pattern: ${absolute}`);
    }
  }

  return absolute;
}

export async function safeReadFile(folderPath: string, relativePath: string): Promise<string> {
  const absolute = validatePath(folderPath, relativePath);
  const stats = await fs.stat(absolute);
  if (stats.size > 10 * 1024 * 1024) {  // 10 MB max
    throw new Error('File too large');
  }
  return await fs.readFile(absolute, 'utf-8');
}
```

---

## Anthropic API Key Security

Never expose to client. Server-side only.

```typescript
// ❌ NEVER do this
'use client';
const apiKey = process.env.ANTHROPIC_API_KEY;  // Exposed in browser bundle!

// ✅ Always do this
'use server';
// or in API route
import { anthropic } from '@/lib/agents/client';

// Per-user usage tracking
export async function trackUsage(userId: string, cost: number) {
  await redis.incrbyfloat(`usage:${userId}:${monthKey()}`, cost);
}
```

---

## Pre-flight Secret Scanning

Before sending content to Anthropic API, scan for secrets:

```typescript
const SECRET_PATTERNS = [
  /AKIA[0-9A-Z]{16}/g,
  /sk-ant-api03-[A-Za-z0-9_-]+/g,
  /sk_live_[0-9a-zA-Z]{24,}/g,  // Stripe
  /ghp_[A-Za-z0-9]{36}/g,        // GitHub PAT
  /-----BEGIN (RSA|OPENSSH|EC) PRIVATE KEY-----/g,
  /(api[_-]?key|password|secret)\s*[:=]\s*["'][^"']{16,}["']/gi,
];

export function scrubSecrets(content: string): { scrubbed: string; foundSecrets: number } {
  let scrubbed = content;
  let foundSecrets = 0;

  for (const pattern of SECRET_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, (match) => {
      foundSecrets++;
      return '[REDACTED-SECRET]';
    });
  }

  return { scrubbed, foundSecrets };
}
```

---

## Backup Strategy

```bash
#!/bin/bash
# /usr/local/bin/projectos-backup.sh

BACKUP_DIR="/backups/projectos"
DATE=$(date +%Y%m%d-%H%M%S)
mkdir -p $BACKUP_DIR

# Database
pg_dump -Fc projectos > $BACKUP_DIR/db-$DATE.dump

# Encrypted backup to remote
gpg --encrypt --recipient backup@yourdomain.com \
  $BACKUP_DIR/db-$DATE.dump

# Upload to remote (rclone to S3/B2)
rclone copy $BACKUP_DIR/db-$DATE.dump.gpg remote:projectos-backups/

# Cleanup old backups (keep 30 days locally, 90 days remote)
find $BACKUP_DIR -name 'db-*.dump' -mtime +30 -delete

# Cron: 0 2 * * * /usr/local/bin/projectos-backup.sh
```

---

## Security Checklist (before going live)

- [ ] HTTPS enforced (Caddy or Cloudflare)
- [ ] Database password is strong (32+ chars random)
- [ ] `NEXTAUTH_SECRET` set to random 32 bytes
- [ ] Anthropic API key in env, never in code
- [ ] Rate limits configured on auth + agent calls
- [ ] CSP headers prevent XSS
- [ ] File path validation blocks `../` traversal
- [ ] RLS enabled on all tenant tables (hosted SaaS only)
- [ ] Backups automated + tested restore
- [ ] Dependency security scan in CI (`npm audit`)
- [ ] Audit log working for all mutations
- [ ] Secret scanning before AI calls
- [ ] 2FA available (optional for Phase 1)
- [ ] SECURITY.md published with contact

---

## Known Threats & Mitigations

| Threat | Impact | Mitigation |
|--------|--------|-----------|
| SQL injection | High | Drizzle ORM parameterized queries |
| XSS in messages | Med | DOMPurify + CSP |
| CSRF | Med | NextAuth CSRF tokens |
| Brute force login | Med | Rate limit + bcrypt |
| Session hijacking | High | httpOnly + Secure + SameSite=Lax cookies |
| Path traversal | High | Path validation, allowlist roots |
| Secrets in chat | Med | Pre-flight scrubbing |
| Anthropic API abuse | High | Per-user cost budget, rate limit |
| File watcher exhaustion | Low | Inactive project suspension |
| DoS via large files | Low | 10MB file limit |
| Supply chain attack | High | Lock versions, audit dependencies |
