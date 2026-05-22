/**
 * Message + Channel store interface.
 *
 * Adapter pattern matching `ToolStore` — tests inject InMemoryMessageStore,
 * production binds Drizzle queries (Vòng 1B Tuần 5).
 */

export type ChannelType = 'discussion' | 'role' | 'private' | 'dm';

export interface Channel {
  id: string;
  projectId: string;
  name: string;
  type: ChannelType;
  description?: string;
  associatedRole?: string;
  archived: boolean;
  createdAt: Date;
}

export interface MessageRefs {
  task_ids?: string[];
  decision_ids?: string[];
  violation_ids?: string[];
  adr_numbers?: number[];
  kpi_names?: string[];
}

export interface Message {
  id: string;
  channelId: string;
  parentId: string | null;
  authorId: string;
  content: string;
  refs: MessageRefs;
  threadCount: number;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
}

export interface MentionRow {
  id: string;
  messageId: string;
  mentionedParticipantId: string | null;
  mentionedRole: string | null;
  acknowledged: boolean;
}

export interface CreateChannelInput {
  projectId: string;
  name: string;
  type?: ChannelType;
  description?: string;
  associatedRole?: string;
}

export interface PostMessageInput {
  channelId: string;
  parentId?: string;
  authorId: string;
  content: string;
  refs?: MessageRefs;
}

export interface ListMessagesFilter {
  channelId: string;
  parentId?: string | null;
  limit?: number;
  since?: Date;
}

export interface MessageStore {
  createChannel(input: CreateChannelInput): Promise<Channel>;
  listChannels(projectId: string): Promise<Channel[]>;
  getChannelByName(projectId: string, name: string): Promise<Channel | null>;
  postMessage(input: PostMessageInput): Promise<Message>;
  listMessages(filter: ListMessagesFilter): Promise<Message[]>;
  getThread(parentId: string): Promise<Message[]>;
  recordMention(messageId: string, opts: {
    participantId?: string;
    role?: string;
  }): Promise<MentionRow>;
  listUnacknowledgedMentions(participantId: string): Promise<MentionRow[]>;
}

// ────────────────────────────────────────────────────────────────────
// In-memory implementation (for tests + Vòng 1B initial demo)
// ────────────────────────────────────────────────────────────────────

export class InMemoryMessageStore implements MessageStore {
  private channels = new Map<string, Channel>();
  private messages = new Map<string, Message>();
  private mentions: MentionRow[] = [];

  private nextId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    const bytes = Array.from({ length: 16 }, () =>
      Math.floor(Math.random() * 256)
    );
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  async createChannel(input: CreateChannelInput): Promise<Channel> {
    const existing = await this.getChannelByName(input.projectId, input.name);
    if (existing) {
      throw new Error(`Channel "${input.name}" already exists in this project`);
    }
    const channel: Channel = {
      id: this.nextId(),
      projectId: input.projectId,
      name: input.name,
      type: input.type ?? 'discussion',
      description: input.description,
      associatedRole: input.associatedRole,
      archived: false,
      createdAt: new Date(),
    };
    this.channels.set(channel.id, channel);
    return channel;
  }

  async listChannels(projectId: string): Promise<Channel[]> {
    return [...this.channels.values()]
      .filter((c) => c.projectId === projectId && !c.archived)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getChannelByName(
    projectId: string,
    name: string
  ): Promise<Channel | null> {
    for (const c of this.channels.values()) {
      if (c.projectId === projectId && c.name === name) return c;
    }
    return null;
  }

  async postMessage(input: PostMessageInput): Promise<Message> {
    if (!this.channels.has(input.channelId)) {
      throw new Error(`Channel ${input.channelId} not found`);
    }
    if (input.parentId && !this.messages.has(input.parentId)) {
      throw new Error(`Parent message ${input.parentId} not found`);
    }
    const message: Message = {
      id: this.nextId(),
      channelId: input.channelId,
      parentId: input.parentId ?? null,
      authorId: input.authorId,
      content: input.content,
      refs: input.refs ?? {},
      threadCount: 0,
      createdAt: new Date(),
      editedAt: null,
      deletedAt: null,
    };
    this.messages.set(message.id, message);

    if (input.parentId) {
      const parent = this.messages.get(input.parentId);
      if (parent) parent.threadCount++;
    }

    return message;
  }

  async listMessages(filter: ListMessagesFilter): Promise<Message[]> {
    const all = [...this.messages.values()].filter((m) => {
      if (m.channelId !== filter.channelId) return false;
      if (m.deletedAt !== null) return false;
      // Default: only top-level messages (parentId === null)
      const wantsParent =
        filter.parentId === undefined ? null : filter.parentId;
      if (m.parentId !== wantsParent) return false;
      if (filter.since && m.createdAt < filter.since) return false;
      return true;
    });
    all.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    return filter.limit ? all.slice(-filter.limit) : all;
  }

  async getThread(parentId: string): Promise<Message[]> {
    return this.listMessages({ channelId: '', parentId }).then((msgs) =>
      // listMessages above filters by channelId, so re-filter properly:
      [...this.messages.values()]
        .filter((m) => m.parentId === parentId && m.deletedAt === null)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    );
  }

  async recordMention(
    messageId: string,
    opts: { participantId?: string; role?: string }
  ): Promise<MentionRow> {
    if (!this.messages.has(messageId)) {
      throw new Error(`Message ${messageId} not found`);
    }
    const m: MentionRow = {
      id: this.nextId(),
      messageId,
      mentionedParticipantId: opts.participantId ?? null,
      mentionedRole: opts.role ?? null,
      acknowledged: false,
    };
    this.mentions.push(m);
    return m;
  }

  async listUnacknowledgedMentions(
    participantId: string
  ): Promise<MentionRow[]> {
    return this.mentions.filter(
      (m) =>
        m.mentionedParticipantId === participantId && !m.acknowledged
    );
  }

  // Test helpers
  __reset(): void {
    this.channels.clear();
    this.messages.clear();
    this.mentions = [];
  }

  __seedChannel(c: Channel): void {
    this.channels.set(c.id, c);
  }
}
