# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in ProjectOS, please report it responsibly:

1. **Do NOT** open a public GitHub issue.
2. Email: **security@projectos.dev** with a detailed description.
3. Include steps to reproduce, impact assessment, and any suggested fix.
4. We will acknowledge receipt within **48 hours**.
5. We aim to release a patch within **7 days** for critical issues.

## Security Measures

ProjectOS implements the following security controls:

### Authentication & Authorization
- NextAuth v5 with JWT sessions (30-day expiry)
- bcrypt password hashing (cost factor 12)
- API key authentication with prefix-based lookup + bcrypt verification
- OAuth 2.1 with PKCE (S256) + token rotation + revocation
- Role-based access control (RBAC) with permission allow-lists
- Rate limiting per identity (token bucket, 3 tiers)

### Input Validation
- Zod schema validation on all API inputs
- HTML entity encoding for user-generated content
- Path traversal protection with segment validation
- SQL injection prevention via Drizzle ORM (parameterized queries)
- Control character stripping

### Transport Security
- HSTS with preload (production)
- CSP (Content Security Policy) with strict directives
- CSRF protection via Origin/Referer validation
- CORS restricted to same-origin by default
- Webhook payloads signed with HMAC-SHA256

### Data Protection
- Sensitive data redaction in logs and audit trails
- No secrets in client bundles (server-only env vars)
- API keys shown once at creation, stored as bcrypt hash
- OAuth client secrets never exposed after registration

### Headers
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- Referrer-Policy: strict-origin-when-cross-origin
- Permissions-Policy: restrictive defaults
- Cross-Origin-Opener-Policy: same-origin
- X-Powered-By header removed

### Dependency Management
- Dependabot enabled for weekly vulnerability scanning
- npm audit integrated into CI pipeline
- Production dependencies minimized

## Architecture Security Notes

- All file system access is path-validated (no `../` escapes)
- AI agent inputs are secret-scrubbed before sending to Anthropic
- Database access goes through store abstraction (never direct SQL in components)
- Middleware validates sessions on all protected routes
