/**
 * Marketplace types — role templates for community sharing.
 *
 * A RoleTemplate is a shareable blueprint that maps to a RoleDefinition
 * when installed into a project's manifest.yaml. Templates include
 * metadata for discovery (category, tags, author) plus the actual
 * role configuration (permissions, tools, resources, prompt).
 */

import { z } from 'zod';

// ── Categories ───────────────────────────────────────────────────

export const ROLE_CATEGORIES = [
  'governance',
  'engineering',
  'security',
  'finance',
  'operations',
  'design',
  'data',
  'compliance',
  'devops',
  'general',
] as const;

export type RoleCategory = (typeof ROLE_CATEGORIES)[number];

// ── Role Template ────────────────────────────────────────────────

export interface RoleTemplate {
  /** Unique slug (URL-safe, e.g. "hardware-safety-reviewer") */
  slug: string;
  /** Display name */
  name: string;
  /** Short description (1-2 sentences) */
  summary: string;
  /** Full description (markdown) */
  description: string;
  /** Category for filtering */
  category: RoleCategory;
  /** Tags for search */
  tags: string[];
  /** Author name */
  author: string;
  /** Semantic version */
  version: string;
  /** Icon emoji */
  icon: string;

  // ── Role configuration (maps to RoleDefinition) ──────────────
  /** Permissions in resource:action form */
  permissions: string[];
  /** MCP tool names allowed */
  allowedTools: string[];
  /** MCP resource URI patterns */
  allowedResources: string[];
  /** Optional base role to extend */
  extendsRole?: string;
  /** Prompt template for MCP prompts/get */
  promptTemplate?: string;

  // ── Metadata ─────────────────────────────────────────────────
  /** Install count (incremented when snippet is copied) */
  installCount: number;
  /** Created timestamp */
  createdAt: Date;
  /** Updated timestamp */
  updatedAt: Date;
  /** Whether this is an official (built-in) template */
  official: boolean;
}

// ── Zod Schemas ──────────────────────────────────────────────────

export const RoleTemplateCreateSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Must be lowercase kebab-case'),
  name: z.string().min(2).max(100),
  summary: z.string().min(10).max(200),
  description: z.string().min(20).max(5000),
  category: z.enum(ROLE_CATEGORIES),
  tags: z.array(z.string().max(30)).max(10),
  author: z.string().min(1).max(100),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Must be semver (e.g. 1.0.0)'),
  icon: z.string().max(4).default('🤖'),

  permissions: z.array(z.string()).min(1),
  allowedTools: z.array(z.string()).min(1),
  allowedResources: z.array(z.string()),
  extendsRole: z.string().optional(),
  promptTemplate: z.string().max(10000).optional(),
});

export type RoleTemplateCreateInput = z.infer<typeof RoleTemplateCreateSchema>;

// ── Search / Filter ──────────────────────────────────────────────

export interface MarketplaceSearchParams {
  query?: string;
  category?: RoleCategory;
  tags?: string[];
  official?: boolean;
  sortBy?: 'popular' | 'newest' | 'name';
  limit?: number;
  offset?: number;
}
