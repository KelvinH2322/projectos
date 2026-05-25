/**
 * InMemory Marketplace Store — role template registry with search.
 */

import type {
  RoleTemplate,
  RoleTemplateCreateInput,
  MarketplaceSearchParams,
} from './types';

export interface MarketplaceStore {
  create(input: RoleTemplateCreateInput): Promise<RoleTemplate>;
  get(slug: string): Promise<RoleTemplate | null>;
  list(params?: MarketplaceSearchParams): Promise<{ items: RoleTemplate[]; total: number }>;
  update(slug: string, patch: Partial<RoleTemplateCreateInput>): Promise<RoleTemplate | null>;
  delete(slug: string): Promise<boolean>;
  incrementInstallCount(slug: string): Promise<number>;
}

export class InMemoryMarketplaceStore implements MarketplaceStore {
  private templates = new Map<string, RoleTemplate>();

  async create(input: RoleTemplateCreateInput): Promise<RoleTemplate> {
    if (this.templates.has(input.slug)) {
      throw new Error(`Role template "${input.slug}" already exists`);
    }

    const template: RoleTemplate = {
      ...input,
      installCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      official: false,
    };

    this.templates.set(template.slug, template);
    return template;
  }

  async get(slug: string): Promise<RoleTemplate | null> {
    return this.templates.get(slug) ?? null;
  }

  async list(params: MarketplaceSearchParams = {}): Promise<{ items: RoleTemplate[]; total: number }> {
    let results = [...this.templates.values()];

    // Filter by category
    if (params.category) {
      results = results.filter((t) => t.category === params.category);
    }

    // Filter by official
    if (params.official !== undefined) {
      results = results.filter((t) => t.official === params.official);
    }

    // Filter by tags
    if (params.tags && params.tags.length > 0) {
      results = results.filter((t) =>
        params.tags!.some((tag) => t.tags.includes(tag))
      );
    }

    // Search by query (name, summary, tags)
    if (params.query) {
      const q = params.query.toLowerCase();
      results = results.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.slug.includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    const total = results.length;

    // Sort
    const sortBy = params.sortBy ?? 'popular';
    switch (sortBy) {
      case 'popular':
        results.sort((a, b) => b.installCount - a.installCount);
        break;
      case 'newest':
        results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
      case 'name':
        results.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }

    // Paginate
    const offset = params.offset ?? 0;
    const limit = params.limit ?? 20;
    results = results.slice(offset, offset + limit);

    return { items: results, total };
  }

  async update(
    slug: string,
    patch: Partial<RoleTemplateCreateInput>
  ): Promise<RoleTemplate | null> {
    const template = this.templates.get(slug);
    if (!template) return null;

    Object.assign(template, patch, { updatedAt: new Date() });
    return template;
  }

  async delete(slug: string): Promise<boolean> {
    return this.templates.delete(slug);
  }

  async incrementInstallCount(slug: string): Promise<number> {
    const template = this.templates.get(slug);
    if (!template) throw new Error(`Role template "${slug}" not found`);
    template.installCount++;
    return template.installCount;
  }

  // ── Seed helper ──────────────────────────────────────────────

  __seed(template: RoleTemplate): void {
    this.templates.set(template.slug, template);
  }

  get _count(): number {
    return this.templates.size;
  }
}
