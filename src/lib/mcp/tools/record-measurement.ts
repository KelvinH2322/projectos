import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore } from '../store';

const input = z.object({
  project_id: z.string().uuid(),
  metric_name: z.string().min(1).max(100),
  value: z.number().finite(),
  unit: z.string().max(20).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export function buildRecordMeasurementTool(store: ToolStore) {
  return defineTool(
    {
      name: 'record_measurement',
      description: 'Record a KPI / lead measure value.',
      inputSchema: input,
    },
    async (input, ctx) => {
      const result = await store.recordMeasurement({
        projectId: input.project_id,
        metricName: input.metric_name,
        value: input.value,
        unit: input.unit,
        recordedById: ctx.participantId,
      });
      return result;
    }
  );
}
