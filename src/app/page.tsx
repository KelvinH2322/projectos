/**
 * Home page — smart redirect
 *
 * - Authenticated user with projects → redirect to /portfolio
 * - Authenticated user with no projects → onboarding
 * - Unauthenticated → landing page with sign-in CTA
 */

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getProjectStore } from '@/lib/project/demo-seed';

export default async function HomePage() {
  const user = await getCurrentUser();

  // Unauthenticated → show landing
  if (!user) {
    return <LandingPage />;
  }

  // Authenticated → check if they have projects
  const store = getProjectStore();
  const projects = await store.listProjects();

  if (projects.length > 0) {
    redirect('/portfolio');
  }

  // No projects → onboarding
  return <OnboardingPage userName={user.name ?? 'there'} />;
}

// ────────────────────────────────────────────────────────────────────
// Landing page (unauthenticated)
// ────────────────────────────────────────────────────────────────────

function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mb-6 text-6xl">🛰️</div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          ProjectOS
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Multi-project AI-native command center for solo founders and small teams.
          Replace Slack + Notion + Linear + Tableau with one MCP-powered platform.
        </p>

        <div className="mt-8 flex items-center justify-center gap-4">
          <Link
            href="/login"
            className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-md border px-6 py-3 text-sm font-medium hover:bg-muted"
          >
            Create account
          </Link>
        </div>

        <div className="mt-12 grid gap-6 text-left sm:grid-cols-3">
          <FeatureCard
            emoji="🤖"
            title="AI agents as teammates"
            description="PMO advisors, QA reviewers, and architects work alongside humans via MCP."
          />
          <FeatureCard
            emoji="📊"
            title="5 governance rules"
            description="Phase gates, WIP limits, decision latency — automated enforcement."
          />
          <FeatureCard
            emoji="🎯"
            title="Multi-project portfolio"
            description="Manage all projects from one dashboard with KPI tracking."
          />
        </div>
      </div>
    </main>
  );
}

function FeatureCard({
  emoji,
  title,
  description,
}: {
  emoji: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <span className="text-2xl">{emoji}</span>
      <h3 className="mt-2 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Onboarding page (authenticated, no projects)
// ────────────────────────────────────────────────────────────────────

function OnboardingPage({ userName }: { userName: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="mx-auto max-w-lg text-center">
        <div className="mb-4 text-5xl">👋</div>
        <h1 className="text-3xl font-bold">
          Welcome, {userName}!
        </h1>
        <p className="mt-3 text-muted-foreground">
          You are all set up. Get started by exploring the demo projects or creating your own.
        </p>

        <div className="mt-8 space-y-4">
          <div className="rounded-lg border bg-card p-5 text-left">
            <h3 className="font-semibold">Getting started checklist</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <CheckItem done label="Create your account" />
              <CheckItem label="Browse demo projects in the portfolio" href="/portfolio" />
              <CheckItem label="Explore the ViPLC project dashboard" href="/p/viplc/dashboard" />
              <CheckItem label="Check conversation hub" href="/conversation" />
              <CheckItem label="Review workspace settings" href="/workspace/settings" />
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

function CheckItem({
  done,
  label,
  href,
}: {
  done?: boolean;
  label: string;
  href?: string;
}) {
  const content = (
    <span className="flex items-center gap-2">
      <span
        className={`flex h-5 w-5 items-center justify-center rounded border text-xs ${
          done
            ? 'border-green-500 bg-green-500 text-white'
            : 'border-muted-foreground/30'
        }`}
      >
        {done ? '✓' : ''}
      </span>
      <span className={done ? 'line-through text-muted-foreground' : ''}>
        {label}
      </span>
    </span>
  );

  if (href) {
    return (
      <li>
        <Link href={href} className="hover:underline">
          {content}
        </Link>
      </li>
    );
  }
  return <li>{content}</li>;
}
