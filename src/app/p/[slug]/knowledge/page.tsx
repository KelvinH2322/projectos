import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { DocNode } from '@/lib/project/types';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ path?: string }>;
}

export default async function KnowledgePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { path } = await searchParams;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const tree = await store.listDocTree(project.id);
  const selectedPath =
    path ?? findFirstFile(tree) ?? 'docs/decisions/ADR-012-ethercat-master.md';
  const doc = await store.getDoc(project.id, selectedPath);

  return (
    <>
      <TabNav projectSlug={slug} activeTab="knowledge" />
      <main className="flex-1 bg-muted/10">
        <div className="flex h-full">
          <nav className="w-72 flex-shrink-0 overflow-y-auto border-r bg-background p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase text-muted-foreground">
              Files
            </h3>
            <Tree nodes={tree} projectSlug={slug} selectedPath={selectedPath} />
          </nav>

          <article className="flex-1 overflow-y-auto p-6">
            {doc ? (
              <>
                <header className="mb-4 border-b pb-3">
                  <p className="text-xs text-muted-foreground">{doc.path}</p>
                  <h2 className="mt-1 text-xl font-semibold">{doc.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Last modified {doc.lastModified.toLocaleString()}
                  </p>
                </header>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-7">
                  {doc.content}
                </pre>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Select a file to view its content.
              </p>
            )}
          </article>
        </div>
      </main>
    </>
  );
}

function Tree({
  nodes,
  projectSlug,
  selectedPath,
  depth = 0,
}: {
  nodes: DocNode[];
  projectSlug: string;
  selectedPath: string;
  depth?: number;
}) {
  return (
    <ul className={cn(depth > 0 && 'ml-3 border-l pl-2')}>
      {nodes.map((n) => (
        <li key={n.path}>
          {n.kind === 'dir' ? (
            <details open className="my-0.5">
              <summary className="cursor-pointer rounded px-1.5 py-1 text-sm hover:bg-muted">
                📁 {basename(n.path)}
              </summary>
              {n.children && (
                <Tree
                  nodes={n.children}
                  projectSlug={projectSlug}
                  selectedPath={selectedPath}
                  depth={depth + 1}
                />
              )}
            </details>
          ) : (
            <Link
              href={`/p/${projectSlug}/knowledge?path=${encodeURIComponent(n.path)}`}
              className={cn(
                'block rounded px-1.5 py-1 text-sm hover:bg-muted',
                n.path === selectedPath && 'bg-muted font-medium'
              )}
            >
              📄 {n.title ?? basename(n.path)}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function basename(p: string): string {
  return p.split('/').pop() ?? p;
}

function findFirstFile(nodes: DocNode[]): string | null {
  for (const n of nodes) {
    if (n.kind === 'file') return n.path;
    if (n.children) {
      const found = findFirstFile(n.children);
      if (found) return found;
    }
  }
  return null;
}
