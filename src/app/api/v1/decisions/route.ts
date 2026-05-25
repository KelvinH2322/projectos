/**
 * POST /api/v1/decisions — Propose a new decision (ADR) in a project.
 *
 * Body:
 *   project_id: string (UUID)
 *   title: string
 *   context?: string (background / why this decision is needed)
 *   decision: string (what was decided)
 *   rationale?: string
 *   alternatives?: Array<{ option, pros[], cons[] }>
 *
 * Auth: Bearer token (API key or OAuth access token)
 *
 * Returns: { ok: true, data: { decision } }
 */

import { z } from 'zod';
import {
  authenticateRequest,
  parseJsonBody,
  jsonOk,
  jsonError,
  jsonValidationError,
  API_ERRORS,
} from '@/lib/api/helpers';
import { emitDecisionProposed } from '@/lib/webhooks/emitter';

const AlternativeSchema = z.object({
  option: z.string().min(1).max(500),
  pros: z.array(z.string()).max(10).default([]),
  cons: z.array(z.string()).max(10).default([]),
});

const ProposeDecisionSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  context: z.string().max(5000).optional(),
  decision: z.string().min(1).max(5000),
  rationale: z.string().max(5000).optional(),
  alternatives: z.array(AlternativeSchema).max(10).optional(),
});

// In-memory decision counter (per project, for ADR numbering)
const globalForDecisions = globalThis as unknown as {
  __decisionCounters?: Map<string, number>;
  __decisions?: Map<string, DecisionRecord>;
};

interface DecisionRecord {
  id: string;
  project_id: string;
  adr_number: number;
  title: string;
  status: 'proposed';
  context?: string;
  decision: string;
  rationale?: string;
  alternatives: Array<{ option: string; pros: string[]; cons: string[] }>;
  proposed_by: string;
  created_at: string;
}

function getDecisionStore() {
  if (!globalForDecisions.__decisionCounters) {
    globalForDecisions.__decisionCounters = new Map();
  }
  if (!globalForDecisions.__decisions) {
    globalForDecisions.__decisions = new Map();
  }
  return {
    counters: globalForDecisions.__decisionCounters,
    decisions: globalForDecisions.__decisions,
  };
}

function nextAdrNumber(counters: Map<string, number>, projectId: string): number {
  const current = counters.get(projectId) ?? 0;
  const next = current + 1;
  counters.set(projectId, next);
  return next;
}

export async function POST(request: Request) {
  // 1. Authenticate
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;
  const { identity } = authResult;

  // 2. Parse body
  const bodyResult = await parseJsonBody(request);
  if ('error' in bodyResult) return bodyResult.error;

  // 3. Validate
  const parsed = ProposeDecisionSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  const { project_id, title, context, decision, rationale, alternatives } = parsed.data;

  try {
    const { counters, decisions } = getDecisionStore();
    const adrNumber = nextAdrNumber(counters, project_id);
    const id = crypto.randomUUID();

    const record: DecisionRecord = {
      id,
      project_id,
      adr_number: adrNumber,
      title,
      status: 'proposed',
      context,
      decision,
      rationale,
      alternatives: alternatives ?? [],
      proposed_by: identity.id,
      created_at: new Date().toISOString(),
    };

    decisions.set(id, record);

    // Fire webhook (non-blocking)
    emitDecisionProposed(project_id, record as unknown as Record<string, unknown>);

    return jsonOk({ decision: record }, 201);
  } catch (err) {
    return jsonError(API_ERRORS.INTERNAL, {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
