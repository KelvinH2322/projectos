/**
 * /marketplace/:slug — Role template detail page.
 *
 * Shows full description, permissions, tools, resources, and a
 * copy-to-clipboard YAML installation snippet.
 */

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { getMarketplaceStore } from '@/lib/marketplace/provider';
import { generateInstallSnippet } from '@/lib/marketplace/snippet';
import { CopySnippetButton } from './copy-button';

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function RoleDetailPage({ params }: Props) {
  const { slug } = await params;
  const store = getMarketplaceStore();
  const role = await store.get(slug);

  if (!role) notFound();

  const snippet = generateInstallSnippet(role);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Breadcrumb */}
          <nav className="text-sm text-muted-foreground">
            <Link href="/marketplace" className="hover:text-foreground">
              Marketplace
            </Link>
            <span className="mx-2">/</span>
            <span className="text-foreground">{role.name}</span>
          </nav>

          {/* Header */}
          <header className="flex items-start gap-4">
            <span className="text-4xl">{role.icon}</span>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold">{role.name}</h1>
                {role.official && (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    Official
                  </span>
                )}
              </div>
              <p className="mt-1 text-muted-foreground">{role.summary}</p>
              <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
                <span>by {role.author}</span>
                <span>v{role.version}</span>
                <span>{role.installCount.toLocaleString()} installs</span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                  {role.category}
                </span>
              </div>
            </div>
          </header>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left: Description + Details */}
            <div className="space-y-6 lg:col-span-2">
              {/* Description */}
              <section className="rounded-lg border bg-card p-5">
                <h2 className="text-lg font-medium">About</h2>
                <div className="mt-3 whitespace-pre-line text-sm text-muted-foreground">
                  {role.description}
                </div>
              </section>

              {/* Install snippet */}
              <section className="rounded-lg border bg-card p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Install</h2>
                  <CopySnippetButton snippet={snippet} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add this to your project&apos;s <code className="rounded bg-muted px-1 text-xs">manifest.yaml</code> under <code className="rounded bg-muted px-1 text-xs">custom_roles</code>:
                </p>
                <pre className="mt-3 overflow-x-auto rounded-md bg-muted p-4 text-xs leading-relaxed">
                  <code>{snippet}</code>
                </pre>
              </section>
            </div>

            {/* Right: Sidebar */}
            <div className="space-y-4">
              {/* Permissions */}
              <section className="rounded-lg border bg-card p-4">
                <h3 className="font-medium">Permissions</h3>
                <ul className="mt-2 space-y-1">
                  {role.permissions.map((p) => (
                    <li key={p} className="text-xs font-mono text-muted-foreground">
                      {p}
                    </li>
                  ))}
                </ul>
              </section>

              {/* Tools */}
              <section className="rounded-lg border bg-card p-4">
                <h3 className="font-medium">Allowed Tools</h3>
                <div className="mt-2 flex flex-wrap gap-1">
                  {role.allowedTools.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-muted px-2 py-0.5 text-xs font-mono"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </section>

              {/* Resources */}
              {role.allowedResources.length > 0 && (
                <section className="rounded-lg border bg-card p-4">
                  <h3 className="font-medium">Resources</h3>
                  <ul className="mt-2 space-y-1">
                    {role.allowedResources.map((r) => (
                      <li key={r} className="truncate text-xs font-mono text-muted-foreground">
                        {r}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Tags */}
              {role.tags.length > 0 && (
                <section className="rounded-lg border bg-card p-4">
                  <h3 className="font-medium">Tags</h3>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {role.tags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/marketplace?q=${encodeURIComponent(tag)}`}
                        className="rounded-full border px-2 py-0.5 text-xs hover:bg-muted"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Extends */}
              {role.extendsRole && (
                <section className="rounded-lg border bg-card p-4">
                  <h3 className="font-medium">Extends</h3>
                  <p className="mt-1 text-sm font-mono text-muted-foreground">
                    {role.extendsRole}
                  </p>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
