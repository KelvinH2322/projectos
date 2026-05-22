import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { Decision } from '@/lib/project/types';
import { voteOnDecision } from './actions';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DecisionsPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const decisions = await store.listDecisions(project.id);
  const grouped = groupBy(decisions, (d) => d.status);

  const accepted = grouped.get('accepted') ?? [];
  const proposed = grouped.get('proposed') ?? [];
  const deprecated = grouped.get('deprecated') ?? [];

  return (
    <>
      <TabNav projectSlug={slug} activeTab="decisions" />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded bg-green-500/10 px-2 py-1 text-green-700 dark:text-green-300">
              ✅ Accepted: {accepted.length}
            </span>
            <span className="rounded bg-amber-500/10 px-2 py-1 text-amber-700 dark:text-amber-300">
              🟡 Proposed: {proposed.length}
            </span>
            <span className="rounded bg-muted px-2 py-1 text-muted-foreground">
              ❌ Deprecated: {deprecated.length}
            </span>
          </div>

          {proposed.length > 0 && (
            <Section title="Pending decisions (action required)">
              {proposed.map((d) => (
                <DecisionCard
                  key={d.id}
                  decision={d}
                  projectSlug={slug}
                  showApprovalForm
                />
              ))}
            </Section>
          )}

          {accepted.length > 0 && (
            <Section title="Accepted (history)">
              {accepted.map((d) => (
                <DecisionCard
                  key={d.id}
                  decision={d}
                  projectSlug={slug}
                  collapsed
                />
              ))}
            </Section>
          )}
        </div>
      </main>
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function DecisionCard({
  decision,
  projectSlug,
  showApprovalForm,
  collapsed,
}: {
  decision: Decision;
  projectSlug: string;
  showApprovalForm?: boolean;
  collapsed?: boolean;
}) {
  const voteAction = voteOnDecision.bind(null, projectSlug, decision.adrNumber);

  return (
    <article className="rounded-lg border bg-card p-5">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'rounded px-2 py-0.5 text-xs font-medium',
            decision.status === 'accepted' && 'bg-green-500/15 text-green-700 dark:text-green-300',
            decision.status === 'proposed' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
            decision.status === 'rejected' && 'bg-red-500/15 text-red-700 dark:text-red-300',
            decision.status === 'deprecated' && 'bg-muted text-muted-foreground'
          )}
        >
          {decision.status.toUpperCase()}
        </span>
        <h3 className="text-lg font-semibold">
          ADR-{String(decision.adrNumber).padStart(3, '0')}: {decision.title}
        </h3>
        {decision.proposedBy && (
          <p className="ml-auto text-xs text-muted-foreground">
            proposed by {decision.proposedBy}
          </p>
        )}
      </header>

      {!collapsed && (
        <>
          {decision.context && (
            <Block label="Context">{decision.context}</Block>
          )}
          <Block label="Decision">{decision.decision}</Block>
          {decision.rationale && (
            <Block label="Rationale">{decision.rationale}</Block>
          )}

          {decision.alternatives.length > 0 && (
            <div className="my-4">
              <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">
                Alternatives
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {decision.alternatives.map((alt, i) => (
                  <li key={i} className="rounded border bg-muted/30 p-3 text-sm">
                    <p className="font-medium">{alt.option}</p>
                    {alt.pros.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-xs text-green-700 dark:text-green-300">
                        {alt.pros.map((x, j) => (
                          <li key={j}>{x}</li>
                        ))}
                      </ul>
                    )}
                    {alt.cons.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-xs text-red-700 dark:text-red-300">
                        {alt.cons.map((x, j) => (
                          <li key={j}>{x}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 border-t pt-3">
            <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">
              Approvals
            </p>
            <ul className="space-y-1 text-sm">
              {decision.approvers.map((a) => (
                <li key={a.name} className="flex items-center gap-2">
                  <span>{a.type === 'agent' ? '🤖' : '👤'}</span>
                  <span className="font-medium">{a.name}</span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-xs',
                      a.vote === 'approve' && 'bg-green-500/10 text-green-700 dark:text-green-300',
                      a.vote === 'reject' && 'bg-red-500/10 text-red-700 dark:text-red-300',
                      a.vote === 'pending' && 'bg-muted text-muted-foreground'
                    )}
                  >
                    {a.vote === 'pending' ? '⏳ pending' : a.vote}
                  </span>
                  {a.comment && (
                    <span className="text-xs text-muted-foreground">— {a.comment}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {showApprovalForm && (
            <form action={voteAction} className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
              <input
                type="text"
                name="comment"
                placeholder="Optional comment"
                className="flex-1 rounded border bg-background px-3 py-1.5 text-sm"
              />
              <Button name="vote" value="approve" type="submit" size="sm">
                👍 Approve
              </Button>
              <Button
                name="vote"
                value="reject"
                type="submit"
                variant="outline"
                size="sm"
              >
                👎 Reject
              </Button>
            </form>
          )}
        </>
      )}
    </article>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="my-3">
      <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
        {label}
      </p>
      <p className="text-sm">{children}</p>
    </div>
  );
}

function groupBy<T, K>(arr: T[], keyFn: (x: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of arr) {
    const k = keyFn(item);
    const list = map.get(k) ?? [];
    list.push(item);
    map.set(k, list);
  }
  return map;
}
