/**
 * Manifest YAML Schema (Vòng 1A)
 *
 * Validates `manifest.yaml` at the root of each ProjectOS project.
 * Source: docs/spec-v2/06-MANIFEST-AND-FILES.md
 *
 * Loaded by the file watcher → parsed → mirrored into Postgres.
 */

import { z } from 'zod';
import {
  validateCustomRolePermissions,
  type PermissionCheckResult,
} from './permissions';

// ────────────────────────────────────────────────────────────────────
// Sub-schemas
// ────────────────────────────────────────────────────────────────────

const ColorHexSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .optional();

const ProjectMetaSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  status: z.enum(['active', 'paused', 'archived']).default('active'),
  icon: z.string().optional(),
  color: ColorHexSchema,
  timezone: z.string().default('UTC'),
});

const HumanParticipantSchema = z.object({
  email: z.string().email(),
  display_name: z.string().min(1),
  roles: z.array(z.string()).default([]),
});

const AgentParticipantSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9_]+$/, 'slug must be lowercase a-z, 0-9, underscore'),
  display_name: z.string().min(1),
  vendor: z.string().optional(),
  roles: z.array(z.string()).min(1),
  role_primary_for: z.array(z.string()).default([]),
  restrictions: z.array(z.string()).default([]),
});

const ParticipantsSchema = z.object({
  humans: z.array(HumanParticipantSchema).default([]),
  agents: z.array(AgentParticipantSchema).default([]),
});

const PhaseSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9_]+$/),
  order: z.number().int().positive(),
  name: z.string().min(1),
  description: z.string().optional(),
  status: z
    .enum(['planned', 'active', 'transitioning', 'completed'])
    .default('planned'),
  started_at: z.string().optional(),
  completed_at: z.string().optional(),
  deliverable_criteria: z
    .object({
      required_task_tags: z.array(z.string()).default([]),
      required_decisions: z.array(z.union([z.string(), z.number()])).default([]),
      coverage_min: z.number().optional(),
    })
    .partial()
    .default({}),
  lead_measures: z
    .array(
      z.object({
        name: z.string(),
        target: z.string().optional(),
        trend: z.string().optional(),
        unit: z.string().optional(),
      })
    )
    .default([]),
});

const ChannelSchema = z.object({
  name: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, 'channel name must be lowercase, digits, hyphens'),
  type: z.enum(['discussion', 'role', 'private', 'dm']).default('discussion'),
  description: z.string().optional(),
  associated_role: z.string().optional(),
  pinned_docs: z.array(z.string()).default([]),
});

const CustomRoleSchema = z
  .object({
    slug: z
      .string()
      .min(1)
      .regex(/^[a-z0-9_]+$/),
    name: z.string().min(1),
    description: z.string().optional(),
    extends: z.string().optional(),
    additional_permissions: z.array(z.string()).default([]),
    additional_tools: z.array(z.string()).default([]),
    prompt_template: z.string().optional(),
    constraints: z.array(z.string()).default([]),
  })
  .superRefine((role, ctx) => {
    // ★ AUDIT FIX #2: enforce permission allow-list at validation time
    const result = validateCustomRolePermissions(
      role.slug,
      role.additional_permissions
    );
    for (const err of result.errors) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['additional_permissions'],
        message: err,
      });
    }
  });

const GovernanceSchema = z
  .object({
    enabled: z.boolean().default(true),
    evaluator: z
      .object({
        interval_minutes: z.number().positive().default(5),
        suppress_in_first_days: z.number().nonnegative().default(7),
      })
      .partial()
      .default({}),
    wip_limits: z
      .object({
        default: z.number().int().positive().default(3),
        by_role: z.record(z.string(), z.number()).default({}),
        by_participant: z.record(z.string(), z.number()).default({}),
      })
      .partial()
      .default({}),
    decision_latency: z
      .object({
        threshold_days: z.number().positive().default(7),
        severity_after_days: z
          .array(
            z.object({
              days: z.number().positive(),
              severity: z.enum(['info', 'warning', 'critical']),
            })
          )
          .default([]),
        escalate_to: z.array(z.string()).default([]),
      })
      .partial()
      .default({}),
    output_activity: z
      .object({
        window: z.string().default('7d'),
        min_deliverables: z.number().int().nonnegative().default(1),
      })
      .partial()
      .default({}),
    lead_measure: z
      .object({
        require_data_after_phase_days: z.number().positive().default(7),
      })
      .partial()
      .default({}),
    disabled_rules: z.array(z.string()).default([]),
  })
  .partial()
  .default({});

const KpiSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  unit: z.string().optional(),
  target: z.string().optional(),
  alert_threshold: z.number().optional(),
  chart_type: z
    .enum(['line', 'bar', 'gauge', 'pie'])
    .default('line'),
});

const McpSchema = z
  .object({
    transports: z
      .array(z.enum(['stdio', 'http', 'sse']))
      .default(['stdio', 'http']),
    http: z
      .object({
        base_url: z.string().url().optional(),
        require_oauth: z.boolean().default(false),
      })
      .partial()
      .default({}),
    expose: z
      .object({
        resources: z.boolean().default(true),
        tools: z.boolean().default(true),
        prompts: z.boolean().default(true),
      })
      .partial()
      .default({}),
  })
  .partial()
  .default({});

// ────────────────────────────────────────────────────────────────────
// ROOT SCHEMA
// ────────────────────────────────────────────────────────────────────

export const ManifestSchema = z.object({
  version: z.literal(1),
  project: ProjectMetaSchema,
  participants: ParticipantsSchema.default({ humans: [], agents: [] }),
  phases: z.array(PhaseSchema).min(1, 'At least one phase is required'),
  channels: z.array(ChannelSchema).default([]),
  custom_roles: z.array(CustomRoleSchema).default([]),
  governance: GovernanceSchema,
  kpis: z.array(KpiSchema).default([]),
  integrations: z.record(z.string(), z.unknown()).default({}),
  mcp: McpSchema,
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type CustomRole = z.infer<typeof CustomRoleSchema>;
export type Phase = z.infer<typeof PhaseSchema>;
export type AgentParticipant = z.infer<typeof AgentParticipantSchema>;

// ────────────────────────────────────────────────────────────────────
// HELPERS
// ────────────────────────────────────────────────────────────────────

export type ParseResult =
  | { ok: true; manifest: Manifest }
  | { ok: false; errors: string[] };

/**
 * Parse + validate a manifest object (post-YAML parse).
 * Returns structured errors for UI display.
 */
export function parseManifest(input: unknown): ParseResult {
  const result = ManifestSchema.safeParse(input);
  if (result.success) {
    return { ok: true, manifest: result.data };
  }
  const errors = result.error.issues.map((issue) => {
    const path = issue.path.join('.');
    return `[${path || 'root'}] ${issue.message}`;
  });
  return { ok: false, errors };
}
