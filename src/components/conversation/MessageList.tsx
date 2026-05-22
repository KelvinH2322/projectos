import type { Message } from '@/lib/messages/store';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  messages: Message[];
  authorLookup: Map<string, { displayName: string; isAgent: boolean }>;
}

export function MessageList({ messages, authorLookup }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        No messages yet. Start the conversation below.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      {messages.map((m) => {
        const author = authorLookup.get(m.authorId);
        return (
          <MessageBubble
            key={m.id}
            message={m}
            authorName={author?.displayName ?? 'Unknown'}
            isAgent={author?.isAgent ?? false}
          />
        );
      })}
    </div>
  );
}
