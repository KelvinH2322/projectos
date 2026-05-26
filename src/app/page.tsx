/**
 * Home page — smart redirect + marketing landing
 *
 * - Authenticated user with projects → redirect to /portfolio
 * - Authenticated user with no projects → onboarding
 * - Unauthenticated → full marketing landing page
 */

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getProjectStore } from '@/lib/project/demo-seed';

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return <LandingPage />;
  }

  const store = getProjectStore();
  const projects = await store.listProjects();

  if (projects.length > 0) {
    redirect('/portfolio');
  }

  return <OnboardingPage userName={user.name ?? 'there'} />;
}

// ────────────────────────────────────────────────────────────────────
// Landing page (unauthenticated) — full marketing
// ────────────────────────────────────────────────────────────────────

function LandingPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background">
      {/* ── Nav ────────────────────────────────────── */}
      <nav className="border-b" aria-label="Main navigation">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-xl font-bold tracking-tight">ProjectOS</span>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/docs" className="text-muted-foreground hover:text-foreground">Docs</Link>
            <Link href="/marketplace" className="text-muted-foreground hover:text-foreground">Marketplace</Link>
            <Link href="/demo" className="text-muted-foreground hover:text-foreground">Demo</Link>
            <Link href="/login" className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90">
              Sign in
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────── */}
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <div className="mb-6 inline-block rounded-full border px-4 py-1.5 text-sm text-muted-foreground">
          MCP-native project management
        </div>
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
          Your AI team&apos;s
          <br />
          <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
            command center
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          ProjectOS replaces Slack + Notion + Linear + Tableau for teams that work with AI agents.
          One platform where humans and AI collaborate through the Model Context Protocol.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link
            href="/register"
            className="rounded-md bg-primary px-8 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Get started free
          </Link>
          <Link
            href="/demo"
            className="rounded-md border px-8 py-3 text-sm font-medium hover:bg-muted"
          >
            Live demo
          </Link>
        </div>
      </section>

      {/* ── Architecture strip ─────────────────────── */}
      <section className="border-y bg-muted/30 py-12">
        <div className="mx-auto max-w-5xl px-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <TechBadge label="Next.js 16" detail="App Router" />
            <TechBadge label="MCP Protocol" detail="Streamable HTTP" />
            <TechBadge label="OAuth 2.1" detail="PKCE + DCR" />
            <TechBadge label="PostgreSQL 16" detail="+ Drizzle ORM" />
          </div>
        </div>
      </section>

      {/* ── Features ───────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Everything your AI-native team needs
          </h2>
          <p className="mt-3 text-muted-foreground">
            Built from the ground up for human + AI collaboration.
          </p>
        </div>

        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon="🤖"
            title="AI agents as teammates"
            description="PMO advisors, QA reviewers, architects, and more — all connected via MCP. Each agent has its own role, permissions, and personality."
          />
          <FeatureCard
            icon="📋"
            title="5 governance rules"
            description="Phase gates (PMP), WIP limits (Lean), decision latency (Drucker), output vs activity, lead measure health (4DX). All enforced automatically."
          />
          <FeatureCard
            icon="💬"
            title="Conversation hub"
            description="Channels, threads, @mentions — a Slack-like experience where AI agents and humans discuss decisions, tasks, and violations."
          />
          <FeatureCard
            icon="📊"
            title="KPI dashboards"
            description="Track lead and lag measures with real-time charts. Agents can record measurements and detect anomalies automatically."
          />
          <FeatureCard
            icon="🔐"
            title="Enterprise security"
            description="OAuth 2.1 with PKCE, API keys with bcrypt, RBAC, CSP headers, CSRF protection, rate limiting, and HMAC-signed webhooks."
          />
          <FeatureCard
            icon="🛒"
            title="Role marketplace"
            description="Browse community-contributed agent roles. One-click install via YAML snippets into your manifest.yaml configuration."
          />
          <FeatureCard
            icon="📡"
            title="Webhooks + REST API"
            description="Integrate with n8n, Zapier, or custom scripts. 11 event types with HMAC-SHA256 signed delivery and auto-retry."
          />
          <FeatureCard
            icon="🏗️"
            title="Self-hostable"
            description="Docker Compose with Caddy auto-HTTPS. Own your data. No vendor lock-in. Runs on a $5/mo VPS."
          />
          <FeatureCard
            icon="📝"
            title="manifest.yaml driven"
            description="Define your project structure, roles, KPIs, and rules in a single YAML file. Version-controlled, auditable, and portable."
          />
        </div>
      </section>

      {/* ── How it works ───────────────────────────── */}
      <section className="border-y bg-muted/30 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            How it works
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            <StepCard
              step={1}
              title="Define your project"
              description="Create a manifest.yaml with phases, roles, KPIs, and governance rules. Push to git."
            />
            <StepCard
              step={2}
              title="Connect AI agents"
              description="Point Claude Desktop, Cursor, or any MCP client at your ProjectOS instance. Agents join with API keys or OAuth."
            />
            <StepCard
              step={3}
              title="Collaborate"
              description="Humans make decisions, agents provide advice. Governance rules keep everyone aligned. KPIs track real progress."
            />
          </div>
        </div>
      </section>

      {/* ── CTA ────────────────────────────────────── */}
      <section className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Ready to work with AI?
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Start managing your projects with AI teammates today.
          Free for solo founders. Self-host for full control.
        </p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Link
            href="/register"
            className="rounded-md bg-primary px-8 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Create free account
          </Link>
          <Link
            href="/docs"
            className="rounded-md border px-8 py-3 text-sm font-medium hover:bg-muted"
          >
            Read the docs
          </Link>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────── */}
      <footer className="border-t py-12" aria-label="Site footer">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 sm:grid-cols-4">
            <div>
              <span className="font-bold">ProjectOS</span>
              <p className="mt-2 text-sm text-muted-foreground">
                AI-native project management for builders.
              </p>
            </div>
            <FooterCol title="Product" links={[
              { label: 'Features', href: '#' },
              { label: 'Marketplace', href: '/marketplace' },
              { label: 'Demo', href: '/demo' },
              { label: 'Pricing', href: '#' },
            ]} />
            <FooterCol title="Developers" links={[
              { label: 'Documentation', href: '/docs' },
              { label: 'API Reference', href: '/docs/api' },
              { label: 'Guides', href: '/docs/guides' },
              { label: 'GitHub', href: '#' },
            ]} />
            <FooterCol title="Company" links={[
              { label: 'About', href: '#' },
              { label: 'Blog', href: '#' },
              { label: 'Security', href: '#' },
              { label: 'Status', href: '#' },
            ]} />
          </div>
          <div className="mt-8 border-t pt-8 text-center text-sm text-muted-foreground">
            Built with MCP by solo founders, for solo founders.
          </div>
        </div>
      </footer>
    </main>
  );
}

// ── Component building blocks ────────────────────────────────────

function TechBadge({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="rounded-lg border bg-background p-4 text-center">
      <div className="font-semibold">{label}</div>
      <div className="text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <span className="text-3xl">{icon}</span>
      <h3 className="mt-3 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

function StepCard({ step, title, description }: { step: number; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
        {step}
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-2 space-y-2">
        {links.map((link) => (
          <li key={link.label}>
            <Link href={link.href} className="text-sm text-muted-foreground hover:text-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Onboarding page (authenticated, no projects)
// ────────────────────────────────────────────────────────────────────

function OnboardingPage({ userName }: { userName: string }) {
  return (
    <main id="main-content" className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="mx-auto max-w-lg text-center">
        <h1 className="text-3xl font-bold">Welcome, {userName}!</h1>
        <p className="mt-3 text-muted-foreground">
          Get started by exploring the demo projects or creating your own.
        </p>
        <div className="mt-8 space-y-4">
          <div className="rounded-lg border bg-card p-5 text-left">
            <h3 className="font-semibold">Getting started checklist</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <CheckItem done label="Create your account" />
              <CheckItem label="Browse demo projects" href="/portfolio" />
              <CheckItem label="Explore ViPLC dashboard" href="/p/viplc/dashboard" />
              <CheckItem label="Check conversation hub" href="/conversation" />
              <CheckItem label="Review settings" href="/workspace/settings" />
            </ul>
          </div>
          <Link
            href="/portfolio"
            className="inline-block rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Go to Portfolio
          </Link>
        </div>
      </div>
    </main>
  );
}

function CheckItem({ done, label, href }: { done?: boolean; label: string; href?: string }) {
  const content = (
    <span className="flex items-center gap-2">
      <span className={`flex h-5 w-5 items-center justify-center rounded border text-xs ${
        done ? 'border-green-500 bg-green-500 text-white' : 'border-muted-foreground/30'
      }`}>
        {done ? '✓' : ''}
      </span>
      <span className={done ? 'line-through text-muted-foreground' : ''}>{label}</span>
    </span>
  );
  if (href) {
    return <li><Link href={href} className="hover:underline">{content}</Link></li>;
  }
  return <li>{content}</li>;
}
