/**
 * Guides — /docs/guides
 *
 * Quick start, MCP integration, self-hosting, manifest reference.
 */

import Link from 'next/link';

export const metadata = {
  title: 'Guides',
  description: 'Quick start, Claude Desktop setup, self-hosting, and manifest.yaml reference.',
};

export default function GuidesPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Guides</h1>
      <p className="mt-3 text-muted-foreground">
        Step-by-step instructions for common workflows.
      </p>

      {/* Quick Start */}
      <Guide id="quickstart" title="Quick Start (5 min)">
        <Step n={1} title="Create an account">
          <p>Visit <Link href="/register" className="text-primary hover:underline">/register</Link> and sign up with email + password.</p>
        </Step>
        <Step n={2} title="Explore the demo">
          <p>A demo project (ViPLC) is pre-loaded. Browse the <Link href="/demo" className="text-primary hover:underline">live demo</Link> to see dashboards, tasks, decisions, and KPIs.</p>
        </Step>
        <Step n={3} title="Connect an AI agent">
          <p>Go to Settings &gt; Agents &gt; Generate API Key. Copy the key and configure your MCP client (see below).</p>
        </Step>
        <Step n={4} title="Start collaborating">
          <p>Your AI agent can post messages, create tasks, propose decisions, and record measurements through the MCP protocol or REST API.</p>
        </Step>
      </Guide>

      {/* Claude Desktop */}
      <Guide id="claude-desktop" title="Claude Desktop Setup">
        <p>Add ProjectOS to Claude Desktop&apos;s MCP configuration:</p>
        <CodeBlock title="claude_desktop_config.json">{`{
  "mcpServers": {
    "projectos": {
      "url": "https://your-domain.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY"
      }
    }
  }
}`}</CodeBlock>
        <p className="mt-4 text-sm text-muted-foreground">
          After saving, restart Claude Desktop. The agent will connect via Streamable HTTP transport
          and have access to all tools permitted by its role.
        </p>
      </Guide>

      {/* Other MCP Clients */}
      <Guide id="mcp-clients" title="Other MCP Clients">
        <div className="space-y-4">
          <ClientSetup
            name="Cursor"
            config={`// .cursor/mcp.json
{
  "mcpServers": {
    "projectos": {
      "url": "https://your-domain.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY"
      }
    }
  }
}`}
          />
          <ClientSetup
            name="Python (MCP SDK)"
            config={`from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

async with streamablehttp_client(
    "https://your-domain.com/mcp",
    headers={"Authorization": "Bearer projectos_pat_YOUR_KEY"}
) as (read, write, _):
    async with ClientSession(read, write) as session:
        await session.initialize()
        tools = await session.list_tools()
        print(f"Connected! {len(tools.tools)} tools available")`}
          />
        </div>
      </Guide>

      {/* Self-Hosting */}
      <Guide id="self-hosting" title="Self-Hosting Guide">
        <Step n={1} title="Prerequisites">
          <ul className="list-disc list-inside text-sm space-y-1">
            <li>Docker + Docker Compose v2</li>
            <li>A domain name with DNS pointing to your server</li>
            <li>1 GB RAM minimum (2 GB recommended)</li>
          </ul>
        </Step>
        <Step n={2} title="Clone and configure">
          <CodeBlock>{`git clone https://github.com/your-org/projectos.git
cd projectos
cp .env.production.example .env.production
# Edit .env.production with your values:
#   DOMAIN, POSTGRES_PASSWORD, NEXTAUTH_SECRET, etc.`}</CodeBlock>
        </Step>
        <Step n={3} title="Start the stack">
          <CodeBlock>{`docker compose -f docker-compose.prod.yml up -d

# Check health:
curl https://your-domain.com/api/health`}</CodeBlock>
        </Step>
        <Step n={4} title="Seed initial data">
          <CodeBlock>{`docker compose -f docker-compose.prod.yml exec app \\
  node scripts/seed-db.js`}</CodeBlock>
        </Step>
        <Step n={5} title="Set up backups">
          <CodeBlock>{`# Add to crontab (daily at 2 AM):
0 2 * * * /path/to/projectos/scripts/backup/backup-db.sh`}</CodeBlock>
        </Step>
        <Step n={6} title="Optional: Monitoring">
          <CodeBlock>{`docker compose -f docker-compose.prod.yml \\
  -f deploy/docker-compose.monitoring.yml up -d
# Grafana: http://localhost:3001`}</CodeBlock>
        </Step>
      </Guide>

      {/* Manifest Reference */}
      <Guide id="manifest" title="manifest.yaml Reference">
        <p>Every project is defined by a <code>manifest.yaml</code> file:</p>
        <CodeBlock title="manifest.yaml">{`version: 1
project:
  name: "My Project"
  slug: "my-project"
  description: "A brief description"

phases:
  - name: "Planning"
    order: 1
    gate_criteria: "PRD approved"
  - name: "Development"
    order: 2
    gate_criteria: "All tests passing"

kpis:
  - name: "Velocity"
    type: "number"
    target: 40
    unit: "story_points"
    frequency: "weekly"

custom_roles:
  - slug: "my_reviewer"
    name: "My Custom Reviewer"
    extends: "qa_reviewer"
    description: "Reviews pull requests"
    permissions:
      - "post_message"
      - "create_task"
      - "propose_decision"
    tools:
      - "post_message"
      - "create_task"

rules:
  phase_gate:
    enabled: true
  wip_limit:
    enabled: true
    max: 5
  decision_latency:
    enabled: true
    max_days: 7`}</CodeBlock>
      </Guide>

      {/* OAuth Flow */}
      <Guide id="oauth" title="OAuth 2.1 Integration">
        <Step n={1} title="Register a client">
          <CodeBlock>{`POST /oauth/register
{
  "client_name": "My MCP Client",
  "redirect_uris": ["https://myapp.com/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}`}</CodeBlock>
        </Step>
        <Step n={2} title="Authorization request (with PKCE)">
          <CodeBlock>{`GET /oauth/authorize?
  response_type=code&
  client_id=pos_CLIENT_ID&
  redirect_uri=https://myapp.com/callback&
  scope=project:viplc role:pmo_advisor&
  code_challenge=CHALLENGE&
  code_challenge_method=S256&
  state=RANDOM_STATE`}</CodeBlock>
        </Step>
        <Step n={3} title="Exchange code for tokens">
          <CodeBlock>{`POST /oauth/token
{
  "grant_type": "authorization_code",
  "code": "AUTH_CODE",
  "redirect_uri": "https://myapp.com/callback",
  "client_id": "pos_CLIENT_ID",
  "code_verifier": "VERIFIER"
}`}</CodeBlock>
        </Step>
      </Guide>
    </main>
  );
}

// ── Reusable doc components ──────────────────────────────────────

function Guide({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-20">
      <h2 className="text-2xl font-bold border-b pb-2">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {n}
      </div>
      <div className="pt-0.5">
        <h3 className="font-semibold">{title}</h3>
        <div className="mt-1 text-sm text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function CodeBlock({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="mt-2">
      {title && <div className="text-xs text-muted-foreground mb-1">{title}</div>}
      <pre className="rounded bg-muted px-4 py-3 text-sm font-mono overflow-x-auto">{children}</pre>
    </div>
  );
}

function ClientSetup({ name, config }: { name: string; config: string }) {
  return (
    <div className="rounded-lg border p-4">
      <h4 className="font-semibold">{name}</h4>
      <pre className="mt-2 rounded bg-muted px-4 py-3 text-sm font-mono overflow-x-auto">{config}</pre>
    </div>
  );
}
