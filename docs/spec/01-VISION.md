# 01 — Vision & Problem Space

## The Problem

In 2026, a **solo founder with Claude Code** can build products that previously
required teams of 5-10 engineers. But the operational stack to manage these
products is still designed for traditional teams:

```
What a solo+AI founder uses today:
├── Slack ($7-15/user/month) — chat, but no project structure
├── Notion ($10/month) — docs, but no real-time chat
├── Linear ($8/month) — sprints, but no AI agents
├── Tableau or Metabase ($10+/month) — KPIs, but disconnected
├── Google Drive — files, no version control
├── Loom — videos, recorded silos
├── Cal.com — meetings (with AI agents? no.)
└── 7+ subscriptions, $50-100/month
```

**Cost is the small problem. The big problems are:**

1. **Context fragmentation** — Decision in Slack, sprint in Linear, doc in Notion → AI can't see all
2. **No AI-native primitives** — AI agents bolted on as "bots", not first-class
3. **No structured decisions** — ADRs live as markdown files nobody reads
4. **No project structure for chat** — Slack has channels, no link to sprints/decisions
5. **File systems ignored** — Your `~/viplc/` folder has the truth, tools don't see it
6. **Multi-project pain** — Switching contexts means re-learning each tool

## The Insight

When you have **AI Executive Agents** (CTO/CPO/CQO/CFO/PMO):

- They need to **read** Master Plan, Risk Register, KPI dashboard — automatically
- They need to **participate** in chat conversations — as equal participants
- They need to **approve** decisions — via structured workflow
- They need to **generate** standup notes, sprint reviews, investor updates
- They need to **see the file system** that Claude Code is editing

A traditional "tool + bot" stack can't do this cleanly.
You need a **product designed around AI agents from day 1**.

## The Vision

```
ProjectOS = Single source of truth for:
  • Strategy (Master Plan, Roadmap)
  • Execution (Sprints, Tasks)
  • Decisions (ADRs, Approvals)
  • Communication (Channels, Threads)
  • Documentation (Markdown synced from filesystem)
  • Analytics (KPIs, EVM, Burn rate)
  • AI Council (5 agents always available)

For:
  • Solo founders with AI
  • Small teams (2-10) building with AI
  • Consultants managing multiple client projects
  • Open-source maintainers running multi-project portfolios
```

## North Star Metrics

After 1 year of using ProjectOS, a founder should be able to say:

1. **"I haven't opened Slack/Notion/Linear in 6 months"** — full replacement
2. **"My AI agents do 80% of project management"** — automation works
3. **"I can switch between 3 projects without context loss"** — multi-project
4. **"Decisions don't slip through cracks anymore"** — structured workflow
5. **"Investor updates take 5 minutes, not 5 hours"** — auto-generation

## Anti-Goals (what ProjectOS is NOT)

- ❌ NOT a code editor (use VS Code / Claude Code)
- ❌ NOT a CI/CD platform (use GitHub Actions)
- ❌ NOT a monitoring tool (use Grafana for runtime metrics)
- ❌ NOT a CRM (use Attio / Hubspot for sales)
- ❌ NOT trying to replace Microsoft 365 / Google Workspace email
- ❌ NOT enterprise SaaS (no SOC 2 / SSO complexity in v1.0)

## Why "Hybrid Web + Future Desktop"

- **Web-first** because:
  - Browser ubiquity, no install friction
  - Easy to demo / share
  - Cross-device (laptop + phone)
  - Future team mode requires multi-user web

- **Tauri desktop later** because:
  - Direct file system access (no browser File API limits)
  - Native notifications
  - Offline-capable
  - Lower latency for power users

## Personas

### Persona 1: "Founder Mode" — Solo + AI Builder

- Background: Ex-engineer turned founder, building hardware/software venture
- Pain: Wears 10 hats, can't track everything, decision quality suffers
- Value from ProjectOS: AI Executive Council offloads 80% of PM work
- Example: You, building ViPLC

### Persona 2: "Consultant" — Multi-project specialist

- Background: Solo consultant or 2-3 person agency
- Pain: 5 clients, each with own Slack/Notion → context switching nightmare
- Value: One UI for all projects, isolated per client
- Multi-project + templates are key

### Persona 3: "Tech Lead" — Small team leader (2-10 people)

- Background: Tech lead at growing startup
- Pain: Slack noise drowns out important decisions
- Value: Decisions as first-class objects, AI agents as senior advisors
- Team mode required (Phase 4)

## Competitive Landscape

| Product | Their angle | Where they fail for our persona |
|---------|------------|--------------------------------|
| **Slack** | Best chat UX | No structure, no AI primitives |
| **Notion** | Best docs UX | Slow, no real-time chat, AI is bolt-on |
| **Linear** | Best sprint UX | Only PM, no chat/docs |
| **Jira+Confluence** | Enterprise PM | Bloated, no AI |
| **Basecamp** | Simple all-in-one | No structured decisions, no AI |
| **Tableplus**/ ClickUp | All-in-one PM | UI heavy, no AI council |
| **Coda** | Docs + apps | No real chat, AI weak |
| **Cursor/Claude Code** | AI coding | Not PM, not multi-project tracking |

**ProjectOS's unique position:**
The ONLY product designed for **solo+AI builders managing multiple projects**
with **AI agents as Executive Council**.

## Business Model (when forked into product)

### Year 1: Open Source + Self-host
- Free, MIT license
- Get traction with solo founder community
- Build template marketplace

### Year 2: Hosted SaaS (optional)
- $20/month/user for managed hosting
- $200/month for teams
- Keep self-host always free

### Year 3: Enterprise features
- SSO, audit logs, advanced compliance
- $500-2000/month per team

## Success Criteria for v1.0

Launch (Day 0 after 24 weeks of build):
- [ ] All 7 modules functional
- [ ] Can manage ViPLC project end-to-end
- [ ] 5 AI agents respond correctly to all standard prompts
- [ ] 3 templates included (industrial, saas, consulting)
- [ ] Self-host docs complete
- [ ] Performance: < 200ms for any UI interaction

6 months post-launch:
- [ ] 1,000 self-hosters
- [ ] 100 hosted SaaS users
- [ ] 10 community templates contributed
- [ ] Featured on Hacker News / Product Hunt

1 year post-launch:
- [ ] $10K MRR from SaaS
- [ ] Team mode shipped
- [ ] 5,000 active self-hosters
