/**
 * GET /api/v1/marketplace/roles — List + search role templates.
 *
 * Query params:
 *   q?: string (search query)
 *   category?: string (filter by category)
 *   sort?: 'popular' | 'newest' | 'name' (default: popular)
 *   limit?: number (default: 20, max: 100)
 *   offset?: number (default: 0)
 *
 * Public endpoint — no auth required.
 */

import { jsonOk } from '@/lib/api/helpers';
import { getMarketplaceStore } from '@/lib/marketplace/provider';
import { ROLE_CATEGORIES, type RoleCategory } from '@/lib/marketplace/types';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get('q') ?? undefined;
  const categoryParam = url.searchParams.get('category');
  const sortParam = url.searchParams.get('sort');

  const category = ROLE_CATEGORIES.includes(categoryParam as RoleCategory)
    ? (categoryParam as RoleCategory)
    : undefined;

  const sortBy =
    sortParam === 'newest' ? 'newest' :
    sortParam === 'name' ? 'name' : 'popular';

  const limit = Math.min(
    Math.max(parseInt(url.searchParams.get('limit') ?? '20', 10) || 20, 1),
    100
  );
  const offset = Math.max(
    parseInt(url.searchParams.get('offset') ?? '0', 10) || 0,
    0
  );

  const store = getMarketplaceStore();
  const { items, total } = await store.list({
    query,
    category,
    sortBy,
    limit,
    offset,
  });

  return jsonOk({
    roles: items.map((r) => ({
      slug: r.slug,
      name: r.name,
      summary: r.summary,
      category: r.category,
      tags: r.tags,
      author: r.author,
      version: r.version,
      icon: r.icon,
      official: r.official,
      install_count: r.installCount,
      extends_role: r.extendsRole ?? null,
    })),
    total,
    limit,
    offset,
  });
}
