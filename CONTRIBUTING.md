# Contributing to ProjectOS

Thanks for your interest in contributing! This guide covers the development
workflow, code standards, and PR process.

## Development Setup

```bash
# Prerequisites: Node.js 22+, Docker, Git

git clone https://github.com/KelvinH2322/projectos.git
cd projectos
npm install

# Start Postgres + Redis
npm run docker:dev:up

# Push schema and seed demo data
npm run db:push
npm run db:seed

# Copy environment config
cp .env.example .env.local
# Set USE_DB=true for Postgres mode

# Start dev server
npm run dev
```

## Code Standards

- **TypeScript strict** — no `any` without `// eslint-disable-next-line` + reason
- **Server Components by default** — use `'use client'` only when needed
- **Zod validation** — all external input validated with Zod schemas
- **Drizzle ORM** — no raw SQL in application code
- **Tailwind v4** — utility-first CSS, no custom CSS unless necessary
- **shadcn/ui** — use existing components before creating new ones

## Commit Conventions

We follow conventional commits:

```
feat(scope): short description
fix(scope): what was broken and how it's fixed
docs(scope): documentation changes
test(scope): test additions or fixes
chore(scope): tooling, CI, dependencies
```

Common scopes: `auth`, `mcp`, `governance`, `ui`, `api`, `security`, `deploy`

## Pull Request Process

1. **Branch from `vong-1A`** (main development branch)
2. **Write tests** — every feature needs test coverage
3. **Pass all checks before submitting:**
   ```bash
   npx tsc --noEmit          # TypeScript
   npx vitest run             # Tests (603+ must pass)
   npm run build              # Production build
   ```
4. **PR description** — explain what and why, not just what changed
5. **One concern per PR** — keep PRs focused and reviewable

## Testing

We use **Vitest** for all tests. Tests live in `tests/` mirroring the `src/lib/` structure.

```bash
npx vitest run                    # Run all tests
npx vitest run tests/security/    # Run specific directory
npx vitest --watch                # Watch mode
```

Test guidelines:
- Use `describe` / `it` with clear descriptions
- Test edge cases and error paths, not just happy path
- Mock external dependencies (Next.js, Node.js APIs)
- Keep tests fast — no real network calls or DB connections

## Project Structure

```
src/lib/          # Business logic (testable, no React)
src/app/          # Next.js pages and API routes
src/components/   # Shared React components
tests/            # Test suites (mirrors src/lib/)
scripts/          # DB seed, backup, utilities
deploy/           # Monitoring configs
```

## Security

- Never commit secrets (`.env.local`, API keys, passwords)
- All user input must be sanitized (`src/lib/security/sanitize.ts`)
- CSRF validation required for state-changing requests
- See `SECURITY.md` for vulnerability reporting

## Questions?

Open an issue or start a discussion. We're happy to help new contributors
get oriented.
