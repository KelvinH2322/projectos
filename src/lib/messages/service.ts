/**
 * Message service — thin façade over MessageStore + mention/slash parsers.
 *
 * Future: integrates NotificationPublisher for real-time fan-out (Vòng 1B Tuần 5).
 */

import type { MessageStore, Message, MessageRefs } from './store';
import { parseMentions, type MentionToken } from './mentions';
import { parseSlashCommands, type SlashRef } from './slash-commands';

export interface PostInput {
  projectId: string;
  channelId: string;
  authorId: string;
  content: string;
  parentId?: string;
}

export interface PostResult {
  message: Message;
  mentions: MentionToken[];
  refs: MessageRefs;
}

/**
 * Resolver — given a role slug, return the primary participant ID.
 * Implementation in `src/lib/auth/primary-agent.ts` (Vòng 1B Tuần 5).
 */
export type PrimaryAgentResolver = (
  projectId: string,
  roleSlug: string
) => Promise<string | null>;

export class MessageService {
  constructor(
    private readonly store: MessageStore,
    private readonly resolvePrimaryAgent?: PrimaryAgentResolver
  ) {}

  /**
   * Post a message:
   * 1. Parse @mentions + slash commands from content
   * 2. Build refs (merge slash-cmd refs into message)
   * 3. Insert message
   * 4. Record mention rows — for roles, resolve to primary agent first
   */
  async postMessage(input: PostInput): Promise<PostResult> {
    const mentions = parseMentions(input.content);
    const slashRefs = parseSlashCommands(input.content);
    const refs = mergeRefs(slashRefs);

    const message = await this.store.postMessage({
      channelId: input.channelId,
      parentId: input.parentId,
      authorId: input.authorId,
      content: input.content,
      refs,
    });

    // Record mentions
    for (const m of mentions) {
      if (m.kind === 'user') {
        await this.store.recordMention(message.id, {
          participantId: m.id,
        });
      } else if (m.kind === 'role') {
        // Resolve to primary agent (audit fix #1)
        if (this.resolvePrimaryAgent) {
          const primaryId = await this.resolvePrimaryAgent(
            input.projectId,
            m.role
          );
          if (primaryId) {
            await this.store.recordMention(message.id, {
              participantId: primaryId,
              role: m.role,
            });
          } else {
            // No primary configured → fall back to role-level mention (broadcast)
            await this.store.recordMention(message.id, { role: m.role });
          }
        } else {
          // No resolver configured → role-level mention
          await this.store.recordMention(message.id, { role: m.role });
        }
      }
    }

    return { message, mentions, refs };
  }
}

function mergeRefs(slashRefs: SlashRef[]): MessageRefs {
  const refs: MessageRefs = {};
  for (const r of slashRefs) {
    switch (r.kind) {
      case 'adr':
        refs.adr_numbers = [...(refs.adr_numbers ?? []), r.number];
        break;
      case 'task':
        refs.task_ids = [...(refs.task_ids ?? []), r.taskKey];
        break;
      case 'violation':
        refs.violation_ids = [...(refs.violation_ids ?? []), r.violationKey];
        break;
      case 'kpi':
        refs.kpi_names = [...(refs.kpi_names ?? []), r.metricName];
        break;
    }
  }
  return refs;
}
