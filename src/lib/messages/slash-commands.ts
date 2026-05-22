/**
 * Slash-command parser for message composer.
 *
 * Source: docs/spec-v2/07-UI-DESIGN.md §1.3 (Composer features)
 *
 * Recognized commands:
 *   /adr 12          → reference to ADR-012
 *   /adr ADR-12      → also valid
 *   /task VPC-042    → reference to task by key
 *   /violation V-789 → reference to violation key
 *   /kpi metric_name → reference to KPI series
 *
 * Returns structured `SlashRef[]` for message metadata; raw text is left
 * intact in the message body so UI can render embeds.
 */

export type SlashRef =
  | { kind: 'adr'; number: number; raw: string }
  | { kind: 'task'; taskKey: string; raw: string }
  | { kind: 'violation'; violationKey: string; raw: string }
  | { kind: 'kpi'; metricName: string; raw: string };

export function parseSlashCommands(content: string): SlashRef[] {
  const refs: SlashRef[] = [];

  // /adr <num-or-ADR-num>
  const adrRe = /(^|\s)\/adr\s+(ADR-)?(\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = adrRe.exec(content)) !== null) {
    refs.push({
      kind: 'adr',
      number: parseInt(m[3], 10),
      raw: m[0].trim(),
    });
  }

  // /task <KEY>  — KEY is uppercase letters + hyphen + digits (e.g., VPC-042)
  const taskRe = /(^|\s)\/task\s+([A-Z]+-\d+)/g;
  while ((m = taskRe.exec(content)) !== null) {
    refs.push({ kind: 'task', taskKey: m[2], raw: m[0].trim() });
  }

  // /violation <KEY>  — usually V-123 or V123
  const vioRe = /(^|\s)\/violation\s+(V-?\d+)/gi;
  while ((m = vioRe.exec(content)) !== null) {
    refs.push({
      kind: 'violation',
      violationKey: m[2].toUpperCase(),
      raw: m[0].trim(),
    });
  }

  // /kpi <metric_name>  — snake_case identifier
  const kpiRe = /(^|\s)\/kpi\s+([a-z][a-z0-9_]*)/g;
  while ((m = kpiRe.exec(content)) !== null) {
    refs.push({
      kind: 'kpi',
      metricName: m[2],
      raw: m[0].trim(),
    });
  }

  return refs;
}

/**
 * Strip slash commands from content (useful if you want a "clean" version
 * to render alongside embeds).
 */
export function stripSlashCommands(content: string): string {
  return content
    .replace(/(^|\s)\/adr\s+(ADR-)?\d+/gi, '$1')
    .replace(/(^|\s)\/task\s+[A-Z]+-\d+/g, '$1')
    .replace(/(^|\s)\/violation\s+V-?\d+/gi, '$1')
    .replace(/(^|\s)\/kpi\s+[a-z][a-z0-9_]*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
