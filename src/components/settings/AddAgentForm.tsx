'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ROLES = [
  'pmo_advisor',
  'qa_reviewer',
  'architect',
  'code_reviewer',
  'scrum_master',
  'doc_curator',
];

interface Props {
  projectSlug: string;
  createAction: (
    formData: FormData
  ) => Promise<{
    rawApiKey: string;
    agentSlug: string;
    agentDisplay: string;
  }>;
}

export function AddAgentForm({ projectSlug, createAction }: Props) {
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [created, setCreated] = useState<{
    rawApiKey: string;
    agentSlug: string;
    agentDisplay: string;
  } | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const result = await createAction(fd);
        setCreated(result);
      } catch (err) {
        alert(err instanceof Error ? err.message : String(err));
      }
    });
  }

  if (created) {
    const config = JSON.stringify(
      {
        mcpServers: {
          [`projectos-${projectSlug}-${created.agentSlug}`]: {
            command: 'npx',
            args: ['-y', '@projectos/mcp-client', 'stdio'],
            env: {
              PROJECTOS_API_KEY: created.rawApiKey,
              PROJECTOS_PROJECT_SLUG: projectSlug,
            },
          },
        },
      },
      null,
      2
    );

    return (
      <div className="space-y-4 rounded-lg border bg-card p-5">
        <div className="rounded bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
          ⚠️ API key shown ONCE. Copy it now — you cannot retrieve it later.
        </div>

        <div>
          <Label>API Key for {created.agentDisplay}</Label>
          <pre className="mt-1 overflow-x-auto rounded bg-muted p-3 text-xs">
            {created.rawApiKey}
          </pre>
        </div>

        <div>
          <Label>Claude Desktop config snippet</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Paste into <code>~/.config/Claude/claude_desktop_config.json</code> or equivalent.
          </p>
          <pre className="mt-1 overflow-x-auto rounded bg-muted p-3 text-xs">
            {config}
          </pre>
        </div>

        <Button
          onClick={() => {
            setCreated(null);
            setShowForm(false);
          }}
          variant="outline"
        >
          Done
        </Button>
      </div>
    );
  }

  if (!showForm) {
    return <Button onClick={() => setShowForm(true)}>+ Add agent</Button>;
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-lg border bg-card p-5"
    >
      <h3 className="font-medium">Add MCP agent</h3>

      <div>
        <Label htmlFor="displayName">Display name</Label>
        <Input
          id="displayName"
          name="displayName"
          required
          placeholder="e.g., PMO Advisor (Claude Desktop)"
        />
      </div>

      <div>
        <Label htmlFor="slug">Slug</Label>
        <Input
          id="slug"
          name="slug"
          required
          pattern="^[a-z0-9_]+$"
          placeholder="e.g., pmo_claude_desktop"
        />
      </div>

      <div>
        <Label htmlFor="vendor">Vendor</Label>
        <Input id="vendor" name="vendor" defaultValue="anthropic" />
      </div>

      <div>
        <Label htmlFor="roles">Roles (comma-separated)</Label>
        <Input
          id="roles"
          name="roles"
          required
          placeholder={ROLES.join(', ')}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Built-in: {ROLES.join(', ')}
        </p>
      </div>

      <div>
        <Label htmlFor="primary_for">Primary for (audit-fix #1)</Label>
        <Input
          id="primary_for"
          name="primary_for"
          placeholder="e.g., pmo_advisor"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          When @mentioned, ONLY the primary receives notification (prevents duplicate replies).
        </p>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Creating…' : 'Create agent'}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowForm(false)}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
