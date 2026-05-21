# 15 — Fork Guide (Start building ProjectOS as a separate product)

## Decision Checkpoint

Before forking, confirm:

- [ ] You've read README.md + 01-VISION.md + 14-ROADMAP.md
- [ ] You have ~24 weeks of capacity (or accept slower)
- [ ] ViPLC is in a stable enough place to allocate time
- [ ] You have Anthropic API budget for development (~$50/month)
- [ ] You're OK with self-hosting initially

If all ✅, proceed.

---

## Step 1: Create the Repo (Day 1)

```bash
# Create new GitHub repo
gh repo create yourusername/projectos --private --description "Multi-project AI command center"

# Clone locally
cd ~/projects
git clone git@github.com:yourusername/projectos.git
cd projectos

# Copy spec docs from ViPLC
mkdir -p docs/spec
cp -r ~/viplc/docs/templates/projectos/* docs/spec/

# Commit spec
git add docs/spec
git commit -m "docs: import initial spec from ViPLC"
git push -u origin main
```

---

## Step 2: Initialize Tech Stack (Day 1-2)

```bash
# Make sure Node.js 22+ and pnpm/npm latest
node --version  # should be 22+

# Initialize Next.js
npx create-next-app@latest . \
  --typescript \
  --tailwind \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-npm \
  --no-eslint  # we'll configure manually

# Initial commit
git add .
git commit -m "feat: initialize Next.js 15 project"

# Install core dependencies
npm install \
  drizzle-orm postgres \
  @tanstack/react-query \
  zustand \
  react-hook-form @hookform/resolvers zod \
  @anthropic-ai/sdk ai @ai-sdk/anthropic \
  next-auth@beta @auth/drizzle-adapter \
  bcryptjs \
  ioredis bullmq \
  chokidar simple-git gray-matter \
  react-markdown remark-gfm rehype-highlight rehype-katex remark-math \
  @tremor/react recharts \
  date-fns lucide-react

npm install -D \
  drizzle-kit \
  @types/bcryptjs \
  @types/better-sqlite3 \
  vitest @vitest/ui \
  @playwright/test \
  @testing-library/react @testing-library/user-event \
  eslint@9 @typescript-eslint/parser @typescript-eslint/eslint-plugin \
  prettier prettier-plugin-tailwindcss \
  husky lint-staged \
  tsx

# Configure shadcn/ui
npx shadcn@latest init --defaults

# Install initial components
npx shadcn@latest add button card dialog input label select sheet tabs toast command dropdown-menu avatar badge separator scroll-area textarea form

git add .
git commit -m "feat: install all core dependencies + shadcn/ui"
```

---

## Step 3: Project Structure (Day 2)

```bash
mkdir -p src/{server,worker,components,lib,app}
mkdir -p src/server/api/routers
mkdir -p src/lib/{db,agents,auth,realtime,crypto,fs,sync}
mkdir -p src/components/{ui,channels,documents,decisions,sprints,risks,analytics,agents}
mkdir -p docker/{postgres,caddy}
mkdir -p scripts

# Create initial files
touch src/lib/db/schema.ts
touch src/lib/db/index.ts
touch src/server/api/trpc.ts
touch src/server/api/root.ts
touch src/worker/index.ts
touch drizzle.config.ts

git add .
git commit -m "feat: scaffold project structure"
```

---

## Step 4: Docker Compose for Dev (Day 2)

```bash
# Create docker-compose.dev.yml
cat > docker-compose.dev.yml <<'EOF'
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: projectos
      POSTGRES_PASSWORD: dev-password-only
      POSTGRES_DB: projectos
    ports:
      - "5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
volumes:
  postgres-data:
EOF

docker compose -f docker-compose.dev.yml up -d

# Verify
docker compose -f docker-compose.dev.yml ps
```

Create `.env.local`:

```bash
cat > .env.local <<'EOF'
DATABASE_URL=postgresql://projectos:dev-password-only@localhost:5432/projectos
REDIS_URL=redis://localhost:6379
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=dev-secret-change-in-prod-$(openssl rand -base64 32)
ANTHROPIC_API_KEY=sk-ant-api03-...your-key-here
ENCRYPTION_KEY=$(openssl rand -hex 32)
ALLOWED_PROJECT_ROOTS=/home/yourname,/Users/yourname,C:\\Users\\yourname
EOF
```

---

## Step 5: First Database Schema (Day 3)

Copy the schema from `docs/spec/04-DATABASE-SCHEMA.md` into `src/lib/db/schema.ts`.

```bash
# Configure Drizzle
cat > drizzle.config.ts <<'EOF'
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
EOF

# Generate first migration
npx drizzle-kit generate

# Apply
npx drizzle-kit migrate
```

---

## Step 6: First Working Page (Day 3-4)

Goal: Login page works, you can authenticate.

Files to create (refer to specs):
- `src/lib/auth/config.ts` — NextAuth setup (see 11-AUTH-SECURITY.md)
- `src/app/api/auth/[...nextauth]/route.ts`
- `src/app/login/page.tsx` — login form
- `src/middleware.ts` — protect routes

Test: visit http://localhost:3000/login, register, login, see dashboard placeholder.

---

## Step 7: Use Claude Code from Here (Week 1+)

From this point, hand off to Claude Code:

```bash
# Open Claude Code in projectos repo
cd ~/projects/projectos
claude

# First message:
> Đọc toàn bộ docs/spec/ (16 files). Sau đó:
> 1. Verify current state matches "Phase 0 Setup" in 14-ROADMAP.md
> 2. List what's done vs what's pending in Sprint 0.1
> 3. Start Sprint 0.2 (migration scripts + seeds)
> Theo PMP/SCRUM discipline: create tasks, work through them sequentially,
> commit at every milestone.
```

Claude will:
- Read all spec docs into context
- Identify gaps vs Phase 0 completion
- Execute remaining setup tasks
- Move to Sprint 1.1 (Auth + Project Hub)

---

## Step 8: Sprint Cadence (Week 2-24)

Every 2 weeks:

### Day 1 of Sprint: Planning
```
> Apply pmo-agent skill. Sprint S{N} Planning:
> - Review previous sprint velocity
> - Pull next stories from 14-ROADMAP.md
> - Validate budget impact
> - Confirm Sprint Goal
> Generate sprint plan in docs/sprints/S{N}-plan.md
```

### Daily: Standup
```
> PMO Agent generate today's standup. Check git activity, TaskList, blockers.
```

### Day 14: Review + Retro
```
> Apply ecc skill. Run Sprint Review with all 5 agents:
> - CTO: tech demo + tech debt summary
> - CQO: quality gates check (5 gates)
> - CFO: EVM update (SPI, CPI)
> - CPO: backlog check, market validation
> - PMO: synthesize, generate retro
> Save reports in docs/sprints/.
```

---

## Step 9: First Deploy (End of Phase 1, Week 9)

```bash
# Provision VPS (Hetzner CX21 ~€5/month)
# SSH in, install Docker

ssh deploy@your-vps
git clone git@github.com:yourusername/projectos.git
cd projectos

# Configure production env
cp .env.example .env.production
# Edit with strong passwords

# Build + start
docker compose --env-file .env.production up -d
docker compose exec app npm run db:migrate

# Configure DNS: projectos.yourdomain.com → vps IP
# Caddy auto-handles HTTPS

# Verify
curl https://projectos.yourdomain.com
```

---

## Step 10: Use ProjectOS to Build ProjectOS (Week 10+)

Once Phase 1 ships, **dogfood**:
- Create "ProjectOS" project IN ProjectOS
- Move all roadmap tracking from docs/ to ProjectOS UI
- Use AI Council for your own sprint reviews
- Eat your own dog food, find bugs, fix them

This is the most powerful validation:
**"If I can manage ProjectOS in ProjectOS, it works."**

---

## Step 11: Phase 2-3 Iteration (Week 10-21)

Following 14-ROADMAP.md, build:
- Phase 2: Multi-project + templates
- Phase 3: AI Power features

Use ProjectOS itself to track progress.

---

## Step 12: Launch (Week 24+)

Pre-launch checklist:
- [ ] All Phase 4 sprints complete
- [ ] Security audit passed
- [ ] Documentation site live
- [ ] Landing page (projectos.dev)
- [ ] 5 closed beta users gave feedback
- [ ] Pricing decided (free self-host, $20/mo hosted)
- [ ] LICENSE chosen (MIT recommended)
- [ ] CHANGELOG.md complete
- [ ] Tauri builds working (3 platforms)

Launch sequence:
1. Soft launch: Twitter/X announcement to your followers
2. Week 2: Hacker News "Show HN" post
3. Week 3: Product Hunt launch
4. Week 4: Indie Hackers post
5. Month 2: Reach out to relevant podcasts

---

## Operating Budget (Estimated, Pre-Revenue)

### Development Phase (Week 1-24)

| Item | Cost |
|------|------|
| VPS (staging) | $10/month × 6 = $60 |
| Domain | $12/year |
| Anthropic API (development) | $30-100/month × 6 = $180-600 |
| Misc tools (Sentry free tier, GitHub free, etc.) | $0 |
| **Total** | **$250-700** |

### Post-Launch (Month 7-12)

| Item | Cost |
|------|------|
| VPS (production) | $20/month × 6 = $120 |
| Backups | $5/month × 6 = $30 |
| Anthropic API | $50/month × 6 = $300 |
| Domain renewal | $0 |
| Sentry (paid tier) | $26/month × 6 = $156 |
| **Total** | **~$610** |

**Year 1 total: ~$1,000-1,500** to build + run ProjectOS.

---

## Time Budget (Solo Founder)

- **30 hours/week × 24 weeks = 720 hours** for v1.0
- **+30 hours for launch activities**
- **= ~750 hours = 4-5 months full-time** OR 6 months at 30h/week

If you have a day job:
- 15 hours/week × 48 weeks = 720 hours = 1 year part-time

---

## When to Quit / Pivot

Honest indicators ProjectOS isn't viable as a product:

- [ ] After Phase 1 dogfood, you don't use it daily for ViPLC
- [ ] No interest from initial 10 demo audience
- [ ] Anthropic prices double and economics break
- [ ] You find a comparable product that's already better

If any of these happen, the spec is still valuable:
- Use it personally as internal tool
- Open-source it for community
- Reuse patterns for next venture

---

## Success Metrics for v1.0

After 24 weeks:

**Technical:**
- All 7 modules functional
- 80%+ test coverage
- < 2s page load
- 99% uptime over 30 days

**User:**
- 3 founders using it (you + 2 friends)
- 1 of them prefers it over their old stack
- Saved 5+ hours/week vs old workflow

**Community (3 months post-launch):**
- 100 GitHub stars
- 10 self-hosters
- 5 issues filed by external users

If all hit → you have a product. Phase 5: monetize.

---

## Help & Resources

- **Spec docs:** docs/spec/ (this folder, after fork)
- **Anthropic SDK:** https://docs.anthropic.com/
- **Next.js docs:** https://nextjs.org/docs
- **Drizzle docs:** https://orm.drizzle.team/
- **shadcn/ui:** https://ui.shadcn.com/
- **Tauri docs:** https://tauri.app/

## Last Words

This spec is intentionally **opinionated**. Many choices are made for you so you
can move fast. If you disagree with a choice, write an ADR-001 in the forked
repo documenting your alternative. Then proceed.

**Action > Perfection.**
