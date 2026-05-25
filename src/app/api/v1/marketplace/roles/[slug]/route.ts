/**
 * GET /api/v1/marketplace/roles/:slug — Get role template detail + install snippet.
 *
 * Public endpoint — no auth required.
 */

import { jsonOk, jsonError, API_ERRORS } from '@/lib/api/helpers';
import { getMarketplaceStore } from '@/lib/marketplace/provider';
import { generateInstallSnippet } from '@/lib/marketplace/snippet';

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: RouteContext) {
  const { slug } = await ctx.params;
  const store = getMarketplaceStore();
  const role = await store.get(slug);

  if (!role) {
    return jsonError(API_ERRORS.NOT_FOUND, {
      message: `Role template "${slug}" not found`,
    });
  }

  const snippet = generateInstallSnippet(role);

  return jsonOk({
    role: {
      slug: role.slug,
      name: role.name,
      summary: role.summary,
      description: role.description,
      category: role.category,
      tags: role.tags,
      author: role.author,
      version: role.version,
      icon: role.icon,
      official: role.official,
      install_count: role.installCount,
      extends_role: role.extendsRole ?? null,
      permissions: role.permissions,
      allowed_tools: role.allowedTools,
      allowed_resources: role.allowedResources,
      prompt_template: role.promptTemplate ?? null,
      created_at: role.createdAt.toISOString(),
      updated_at: role.updatedAt.toISOString(),
    },
    install_snippet: snippet,
  });
}
