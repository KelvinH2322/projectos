/**
 * Launch Checklist — /docs/launch
 *
 * Step-by-step deployment and go-live checklist.
 * Also serves as a Show HN / Product Hunt reference.
 */

import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Launch Checklist',
  description: 'Step-by-step checklist to deploy and launch your ProjectOS instance.',
};

export default function LaunchChecklistPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Launch Checklist</h1>
      <p className="mt-3 text-muted-foreground">
        Everything you need to go from zero to a running ProjectOS instance.
      </p>

      {/* Pre-launch */}
      <Section title="Pre-launch" icon="1">
        <CheckItem label="Clone the repository and install dependencies" />
        <CheckItem label="Review .env.production.example and prepare your .env.production" />
        <CheckItem label="Choose a domain name and configure DNS" />
        <CheckItem label="Generate secrets: NEXTAUTH_SECRET, POSTGRES_PASSWORD, METRICS_SECRET" />
        <CheckItem label="(Optional) Generate BACKUP_ENCRYPT_KEY for encrypted backups" />
      </Section>

      {/* Deploy */}
      <Section title="Deploy" icon="2">
        <CheckItem label="Build and start the Docker stack">
          <Code>docker compose -f docker-compose.prod.yml up -d</Code>
        </CheckItem>
        <CheckItem label="Verify Caddy obtains TLS certificate (check logs)">
          <Code>docker compose -f docker-compose.prod.yml logs caddy</Code>
        </CheckItem>
        <CheckItem label="Run database seed">
          <Code>docker compose -f docker-compose.prod.yml exec app node scripts/seed-db.js</Code>
        </CheckItem>
        <CheckItem label="Verify health endpoint">
          <Code>curl https://your-domain.com/api/health</Code>
        </CheckItem>
      </Section>

      {/* Configure */}
      <Section title="Configure" icon="3">
        <CheckItem label="Create your admin account at /register" />
        <CheckItem label="Create your first project via the UI" />
        <CheckItem label="Generate an API key in Settings > Agents" />
        <CheckItem label="Configure governance rules in Settings > Rules" />
      </Section>

      {/* Connect agents */}
      <Section title="Connect AI Agents" icon="4">
        <CheckItem label="Add ProjectOS to Claude Desktop config">
          <Code>{`{
  "mcpServers": {
    "projectos": {
      "url": "https://your-domain.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY"
      }
    }
  }
}`}</Code>
        </CheckItem>
        <CheckItem label="Restart Claude Desktop and verify connection" />
        <CheckItem label="Test: ask the agent to post a message or create a task" />
        <CheckItem label="(Optional) Connect additional MCP clients (Cursor, Python SDK)" />
      </Section>

      {/* Verify */}
      <Section title="Verify" icon="5">
        <CheckItem label="Landing page loads at your domain" />
        <CheckItem label="Demo page shows ViPLC project data at /demo" />
        <CheckItem label="Login and registration work" />
        <CheckItem label="API responds: curl /api/v1/marketplace/roles" />
        <CheckItem label="MCP agent can call tools (post_message, create_task)" />
        <CheckItem label="Governance rules detect violations" />
        <CheckItem label="Webhooks fire on events (if configured)" />
        <CheckItem label="Prometheus metrics available at /api/metrics" />
      </Section>

      {/* Post-launch */}
      <Section title="Post-launch" icon="6">
        <CheckItem label="Set up automated backups (crontab)" />
        <CheckItem label="Enable monitoring stack (Prometheus + Grafana)">
          <Code>{`docker compose -f docker-compose.prod.yml \\
  -f deploy/docker-compose.monitoring.yml up -d`}</Code>
        </CheckItem>
        <CheckItem label="Configure alert notification channel (email/Slack)" />
        <CheckItem label="Test backup restore procedure" />
        <CheckItem label="Review Dependabot alerts weekly" />
      </Section>

      {/* CTA */}
      <div className="mt-12 rounded-xl border bg-muted/30 p-8 text-center">
        <h3 className="text-xl font-bold">Need help?</h3>
        <p className="mt-2 text-muted-foreground">
          Check the guides or open an issue on GitHub.
        </p>
        <div className="mt-4 flex items-center justify-center gap-4">
          <Link
            href="/docs/guides"
            className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Read the guides
          </Link>
          <Link
            href="/docs/api"
            className="rounded-md border px-6 py-2.5 text-sm font-medium hover:bg-muted"
          >
            API reference
          </Link>
        </div>
      </div>
    </main>
  );
}

// ── Components ──────────────────────────────────────────────────

function Section({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {icon}
        </span>
        <h2 className="text-2xl font-bold">{title}</h2>
      </div>
      <div className="ml-11 mt-4 space-y-3">{children}</div>
    </section>
  );
}

function CheckItem({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-muted-foreground/30 text-xs">
      </span>
      <div>
        <span className="text-sm">{label}</span>
        {children}
      </div>
    </div>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <pre className="mt-2 rounded bg-muted px-4 py-3 text-xs font-mono overflow-x-auto">
      {children}
    </pre>
  );
}
