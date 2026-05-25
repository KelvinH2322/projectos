/**
 * POST /api/v1/measurements — Record a KPI / lead measure value.
 *
 * Body:
 *   project_id: string (UUID)
 *   metric_name: string
 *   value: number
 *   unit?: string
 *
 * Auth: Bearer token (API key or OAuth access token)
 *
 * Returns: { ok: true, data: { id } }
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
import { InMemoryToolStore } from '@/lib/mcp/store';
import { emitMeasurementRecorded } from '@/lib/webhooks/emitter';

const RecordMeasurementSchema = z.object({
  project_id: z.string().uuid(),
  metric_name: z.string().min(1).max(100),
  value: z.number().finite(),
  unit: z.string().max(20).optional(),
});

// Singleton store
const globalForApi = globalThis as unknown as { __apiMeasurementStore?: InMemoryToolStore };
function getToolStore(): InMemoryToolStore {
  if (!globalForApi.__apiMeasurementStore) {
    globalForApi.__apiMeasurementStore = new InMemoryToolStore();
  }
  return globalForApi.__apiMeasurementStore;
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
  const parsed = RecordMeasurementSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  const { project_id, metric_name, value, unit } = parsed.data;

  try {
    const store = getToolStore();
    const result = await store.recordMeasurement({
      projectId: project_id,
      metricName: metric_name,
      value,
      unit,
      recordedById: identity.id,
    });

    const measurementData = {
      id: result.id,
      project_id,
      metric_name,
      value,
      unit: unit ?? null,
      recorded_by: identity.id,
      recorded_at: new Date().toISOString(),
    };

    // Fire webhook (non-blocking)
    emitMeasurementRecorded(project_id, measurementData);

    return jsonOk(measurementData, 201);
  } catch (err) {
    return jsonError(API_ERRORS.INTERNAL, {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
