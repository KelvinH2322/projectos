/**
 * Registry of all governance rules.
 *
 * To add a new rule: implement Rule interface, add import + entry here.
 */

import type { Rule } from '../types';
import { phaseGateRule } from './phase-gate';
import { wipLimitRule } from './wip-limit';
import { decisionLatencyRule } from './decision-latency';
import { outputVsActivityRule } from './output-vs-activity';
import { leadMeasureRule } from './lead-measure';

export const ALL_RULES: readonly Rule[] = [
  phaseGateRule,
  wipLimitRule,
  decisionLatencyRule,
  outputVsActivityRule,
  leadMeasureRule,
] as const;

export {
  phaseGateRule,
  wipLimitRule,
  decisionLatencyRule,
  outputVsActivityRule,
  leadMeasureRule,
};
