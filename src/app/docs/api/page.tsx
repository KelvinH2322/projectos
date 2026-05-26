/**
 * API Reference — /docs/api
 *
 * Complete REST API v1 documentation: endpoints, auth, webhooks, error codes.
 */

export const metadata = {
  title: 'API Reference',
  description: 'REST API v1 endpoints, authentication, webhooks, and error codes.',
};

export default function ApiReferencePage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight">API Reference</h1>
      <p className="mt-3 text-muted-foreground">
        ProjectOS REST API v1 — all endpoints use JSON and require Bearer authentication.
      </p>

      {/* TOC */}
      <nav className="mt-8 rounded-lg border bg-muted/30 p-4" aria-label="Table of contents">
        <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Contents</h2>
        <ul className="mt-2 space-y-1 text-sm">
          <li><a href="#auth" className="text-primary hover:underline">Authentication</a></li>
          <li><a href="#messages" className="text-primary hover:underline">Messages</a></li>
          <li><a href="#tasks" className="text-primary hover:underline">Tasks</a></li>
          <li><a href="#decisions" className="text-primary hover:underline">Decisions</a></li>
          <li><a href="#measurements" className="text-primary hover:underline">Measurements</a></li>
          <li><a href="#webhooks" className="text-primary hover:underline">Webhooks</a></li>
          <li><a href="#marketplace-api" className="text-primary hover:underline">Marketplace</a></li>
          <li><a href="#errors" className="text-primary hover:underline">Error Codes</a></li>
          <li><a href="#webhook-events" className="text-primary hover:underline">Webhook Events</a></li>
        </ul>
      </nav>

      {/* Auth */}
      <Section id="auth" title="Authentication">
        <p>Two authentication methods are supported:</p>
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border p-4">
            <h4 className="font-semibold">API Key</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Generated in Settings &gt; Agents. Format: <code>projectos_pat_&lt;48-hex&gt;</code>
            </p>
            <CodeBlock>{`Authorization: Bearer projectos_pat_abc123...`}</CodeBlock>
          </div>
          <div className="rounded-lg border p-4">
            <h4 className="font-semibold">OAuth 2.1 Access Token</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Obtained via OAuth flow with PKCE. Format: <code>pos_at_&lt;hex&gt;</code>
            </p>
            <CodeBlock>{`Authorization: Bearer pos_at_abc123...`}</CodeBlock>
          </div>
        </div>
      </Section>

      {/* Messages */}
      <Section id="messages" title="Messages">
        <Endpoint method="POST" path="/api/v1/messages" description="Post a message to a channel.">
          <CodeBlock>{`{
  "channel": "general",
  "content": "Hello from the API!",
  "projectId": "viplc"
}`}</CodeBlock>
        </Endpoint>
      </Section>

      {/* Tasks */}
      <Section id="tasks" title="Tasks">
        <Endpoint method="POST" path="/api/v1/tasks" description="Create a new task.">
          <CodeBlock>{`{
  "projectId": "viplc",
  "title": "Review safety documentation",
  "assignee": "hardware_safety_reviewer",
  "priority": "high"
}`}</CodeBlock>
        </Endpoint>
      </Section>

      {/* Decisions */}
      <Section id="decisions" title="Decisions">
        <Endpoint method="POST" path="/api/v1/decisions" description="Propose a new decision (ADR).">
          <CodeBlock>{`{
  "projectId": "viplc",
  "title": "Adopt React 19 for frontend",
  "context": "Need concurrent features for real-time updates",
  "proposedBy": "system_architect"
}`}</CodeBlock>
        </Endpoint>
      </Section>

      {/* Measurements */}
      <Section id="measurements" title="Measurements">
        <Endpoint method="POST" path="/api/v1/measurements" description="Record a KPI measurement.">
          <CodeBlock>{`{
  "projectId": "viplc",
  "kpiId": "velocity",
  "value": 42,
  "unit": "story_points"
}`}</CodeBlock>
        </Endpoint>
      </Section>

      {/* Webhooks */}
      <Section id="webhooks" title="Webhooks">
        <Endpoint method="GET" path="/api/v1/webhooks" description="List all webhooks (secrets redacted)." />
        <Endpoint method="POST" path="/api/v1/webhooks" description="Create a new webhook subscription.">
          <CodeBlock>{`{
  "url": "https://example.com/hook",
  "events": ["task.created", "message.posted"],
  "description": "Notify Slack on new tasks"
}`}</CodeBlock>
        </Endpoint>
        <Endpoint method="GET" path="/api/v1/webhooks/:id" description="Get webhook details." />
        <Endpoint method="PATCH" path="/api/v1/webhooks/:id" description="Update webhook (url, events, active)." />
        <Endpoint method="DELETE" path="/api/v1/webhooks/:id" description="Delete a webhook." />
        <Endpoint method="GET" path="/api/v1/webhooks/:id/deliveries" description="Get delivery log (last N attempts)." />
      </Section>

      {/* Marketplace */}
      <Section id="marketplace-api" title="Marketplace">
        <p className="text-sm text-muted-foreground mb-4">Public endpoints — no authentication required.</p>
        <Endpoint method="GET" path="/api/v1/marketplace/roles" description="List/search role templates. Query params: q, category, sort, limit, offset." />
        <Endpoint method="GET" path="/api/v1/marketplace/roles/:slug" description="Get role detail + YAML install snippet." />
      </Section>

      {/* Error Codes */}
      <Section id="errors" title="Error Codes">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-2 pr-4 font-medium">HTTP</th>
                <th className="py-2 pr-4 font-medium">Code</th>
                <th className="py-2 font-medium">Meaning</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b"><td className="py-2 pr-4">400</td><td className="pr-4">-32003</td><td>Validation error (check <code>issues</code> field)</td></tr>
              <tr className="border-b"><td className="py-2 pr-4">401</td><td className="pr-4">-32001</td><td>Invalid or missing Bearer token</td></tr>
              <tr className="border-b"><td className="py-2 pr-4">403</td><td className="pr-4">-32001</td><td>Permission denied for this role</td></tr>
              <tr className="border-b"><td className="py-2 pr-4">404</td><td className="pr-4">-32004</td><td>Resource not found</td></tr>
              <tr className="border-b"><td className="py-2 pr-4">429</td><td className="pr-4">-32005</td><td>Rate limit exceeded (check <code>Retry-After</code> header)</td></tr>
              <tr><td className="py-2 pr-4">500</td><td className="pr-4">-32000</td><td>Internal server error</td></tr>
            </tbody>
          </table>
        </div>
      </Section>

      {/* Webhook Events */}
      <Section id="webhook-events" title="Webhook Events">
        <p className="text-sm text-muted-foreground mb-4">
          Payloads are signed with HMAC-SHA256. Verify using the <code>X-ProjectOS-Signature</code> header.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-2 pr-4 font-medium">Event</th>
                <th className="py-2 font-medium">Trigger</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              {[
                ['task.created', 'New task created'],
                ['task.updated', 'Task status or fields changed'],
                ['task.completed', 'Task marked as done'],
                ['message.posted', 'New message in a channel'],
                ['decision.proposed', 'New ADR proposed'],
                ['decision.approved', 'Decision approved by human'],
                ['decision.rejected', 'Decision rejected'],
                ['measurement.recorded', 'KPI measurement recorded'],
                ['violation.detected', 'Governance rule violation'],
                ['violation.resolved', 'Violation resolved or acknowledged'],
                ['member.joined', 'New member joined workspace'],
              ].map(([event, trigger]) => (
                <tr key={event} className="border-b">
                  <td className="py-2 pr-4"><code>{event}</code></td>
                  <td>{trigger}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </main>
  );
}

// ── Reusable doc components ──────────────────────────────────────

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-20">
      <h2 className="text-2xl font-bold border-b pb-2">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Endpoint({ method, path, description, children }: {
  method: string; path: string; description: string; children?: React.ReactNode;
}) {
  const colors: Record<string, string> = {
    GET: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    POST: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    PATCH: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    DELETE: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  };

  return (
    <div className="mt-4 rounded-lg border p-4">
      <div className="flex items-center gap-3">
        <span className={`rounded px-2 py-0.5 text-xs font-bold ${colors[method] ?? 'bg-muted'}`}>
          {method}
        </span>
        <code className="text-sm font-mono">{path}</code>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      {children}
    </div>
  );
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  return (
    <pre className="mt-3 rounded bg-muted px-4 py-3 text-sm font-mono overflow-x-auto">
      {children}
    </pre>
  );
}
