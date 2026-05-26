/**
 * /marketplace — Browse community role templates.
 *
 * Server-rendered catalog with category filtering and search.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { getMarketplaceStore } from '@/lib/marketplace/provider';

export const metadata: Metadata = {
  title: 'Role Marketplace',
  description: 'Browse community-contributed AI agent role templates for ProjectOS.',
};
import { ROLE_CATEGORIES, type RoleCategory } from '@/lib/marketplace/types';

interface Props {
  searchParams: Promise<{
    q?: string;
    category?: string;
    sort?: string;
  }>;
}

export default async function MarketplacePage({ searchParams }: Props) {
  const params = await searchParams;
  const store = getMarketplaceStore();

  const category = ROLE_CATEGORIES.includes(params.category as RoleCategory)
    ? (params.category as RoleCategory)
    : undefined;

  const sortBy =
    params.sort === 'newest' ? 'newest' :
    params.sort === 'name' ? 'name' : 'popular';

  const { items, total } = await store.list({
    query: params.q,
    category,
    sortBy: sortBy as 'popular' | 'newest' | 'name',
    limit: 50,
  });

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <header>
            <h1 className="text-3xl font-semibold">Role Marketplace</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {total} role template{total === 1 ? '' : 's'} available.
              Install any role into your project with one snippet.
            </p>
          </header>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <form className="flex-1" action="/marketplace" method="get">
              {category && <input type="hidden" name="category" value={category} />}
              <input type="hidden" name="sort" value={sortBy} />
              <input
                type="text"
                name="q"
                defaultValue={params.q ?? ''}
                placeholder="Search roles..."
                className="w-full max-w-sm rounded-md border bg-card px-3 py-1.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </form>

            {/* Sort */}
            <div className="flex items-center gap-1 text-sm">
              <span className="text-muted-foreground">Sort:</span>
              <SortLink href={buildUrl(params.q, category, 'popular')} active={sortBy === 'popular'}>Popular</SortLink>
              <SortLink href={buildUrl(params.q, category, 'newest')} active={sortBy === 'newest'}>Newest</SortLink>
              <SortLink href={buildUrl(params.q, category, 'name')} active={sortBy === 'name'}>A-Z</SortLink>
            </div>
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap gap-2">
            <CategoryPill href={buildUrl(params.q, undefined, sortBy)} active={!category}>
              All
            </CategoryPill>
            {ROLE_CATEGORIES.map((cat) => (
              <CategoryPill
                key={cat}
                href={buildUrl(params.q, cat, sortBy)}
                active={category === cat}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </CategoryPill>
            ))}
          </div>

          {/* Results */}
          {items.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              No roles found. Try a different search or category.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((role) => (
                <Link
                  key={role.slug}
                  href={`/marketplace/${role.slug}`}
                  className="group rounded-lg border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/50"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{role.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-medium group-hover:text-primary">
                          {role.name}
                        </h3>
                        {role.official && (
                          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                            Official
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {role.summary}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="rounded bg-muted px-1.5 py-0.5">
                      {role.category}
                    </span>
                    <span>{role.installCount.toLocaleString()} installs</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

// ── Helper components ────────────────────────────────────────────

function SortLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded px-2 py-0.5 ${active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
    >
      {children}
    </Link>
  );
}

function CategoryPill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 text-sm transition-colors ${
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border hover:border-primary/50 hover:bg-muted'
      }`}
    >
      {children}
    </Link>
  );
}

function buildUrl(q?: string, category?: string, sort?: string): string {
  const p = new URLSearchParams();
  if (q) p.set('q', q);
  if (category) p.set('category', category);
  if (sort && sort !== 'popular') p.set('sort', sort);
  const qs = p.toString();
  return `/marketplace${qs ? `?${qs}` : ''}`;
}
