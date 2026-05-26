/**
 * Documentation hub — /docs
 *
 * Server-rendered overview with links to API reference, guides, and examples.
 */

import Link from 'next/link';

export const metadata = {
  title: 'Documentation',
  description: 'API reference, integration guides, and getting started with ProjectOS.',
};

export default function DocsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Documentation</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Everything you need to integrate with ProjectOS.
      </p>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        <DocCard
          href="/docs/api"
          title="API Reference"
          description="REST API v1 endpoints, authentication, rate limits, error codes, and webhook events."
          icon="📡"
        />
        <DocCard
          href="/docs/guides"
          title="Guides"
          description="Quick start, Claude Desktop setup, self-hosting, manifest.yaml reference, and MCP integration."
          icon="📖"
        />
        <DocCard
          href="/marketplace"
          title="Role Marketplace"
          description="Browse community-contributed agent roles. One-click YAML install snippets."
          icon="🛒"
        />
        <DocCard
          href="/demo"
          title="Live Demo"
          description="Explore a read-only demo project with dashboard, tasks, decisions, and KPIs."
          icon="🎮"
        />
        <DocCard
          href="/docs/launch"
          title="Launch Checklist"
          description="Step-by-step checklist to deploy, configure, and go live with ProjectOS."
          icon="🚀"
        />
      </div>

      {/* Quick reference */}
      <section className="mt-16">
        <h2 className="text-2xl font-bold">Quick Reference</h2>

        <div className="mt-6 space-y-6">
          <RefSection title="Base URL">
            <code className="block rounded bg-muted px-4 py-3 text-sm font-mono">
              https://your-domain.com/api/v1
            </code>
          </RefSection>

          <RefSection title="Authentication">
            <p className="text-sm text-muted-foreground mb-2">
              All API requests require a Bearer token — either an API key or OAuth access token.
            </p>
            <code className="block rounded bg-muted px-4 py-3 text-sm font-mono">
              Authorization: Bearer projectos_pat_...
            </code>
          </RefSection>

          <RefSection title="Response Format">
            <pre className="rounded bg-muted px-4 py-3 text-sm font-mono overflow-x-auto">{`// Success
{ "ok": true, "data": { ... } }

// Error
{ "ok": false, "error": { "code": -32001, "message": "..." } }`}</pre>
          </RefSection>

          <RefSection title="Rate Limits">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4 font-medium">Tier</th>
                    <th className="py-2 pr-4 font-medium">Limit</th>
                    <th className="py-2 font-medium">Window</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b"><td className="py-2 pr-4">Default</td><td className="pr-4">60 req</td><td>per minute</td></tr>
                  <tr className="border-b"><td className="py-2 pr-4">API</td><td className="pr-4">120 req</td><td>per minute</td></tr>
                  <tr><td className="py-2 pr-4">Webhook</td><td className="pr-4">30 req</td><td>per minute</td></tr>
                </tbody>
              </table>
            </div>
          </RefSection>
        </div>
      </section>
    </main>
  );
}

function DocCard({ href, title, description, icon }: {
  href: string; title: string; description: string; icon: string;
}) {
  return (
    <Link href={href} className="group rounded-xl border bg-card p-6 hover:border-primary/50 transition-colors">
      <span className="text-3xl">{icon}</span>
      <h3 className="mt-3 text-lg font-semibold group-hover:text-primary">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </Link>
  );
}

function RefSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-2">{children}</div>
    </div>
  );
}
