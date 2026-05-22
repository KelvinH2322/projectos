import { cn } from '@/lib/utils';
import type { Message, MessageRefs } from '@/lib/messages/store';

interface MessageBubbleProps {
  message: Message;
  authorName: string;
  authorEmoji?: string;
  isAgent?: boolean;
}

export function MessageBubble({
  message,
  authorName,
  authorEmoji,
  isAgent = false,
}: MessageBubbleProps) {
  const time = message.createdAt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-4 shadow-sm',
        isAgent && 'border-l-4 border-l-indigo-500'
      )}
    >
      <header className="mb-1.5 flex items-center gap-2 text-sm">
        <span className="text-lg">{authorEmoji ?? (isAgent ? '🤖' : '👤')}</span>
        <span className="font-medium">{authorName}</span>
        {isAgent && (
          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            Agent
          </span>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{time}</span>
      </header>
      <div className="prose prose-sm max-w-none whitespace-pre-wrap dark:prose-invert">
        {message.content}
      </div>
      <RefsLine refs={message.refs} />
      {message.threadCount > 0 && (
        <footer className="mt-2 text-xs text-muted-foreground">
          💬 {message.threadCount} {message.threadCount === 1 ? 'reply' : 'replies'}
        </footer>
      )}
    </div>
  );
}

function RefsLine({ refs }: { refs: MessageRefs }) {
  const items: string[] = [];
  if (refs.adr_numbers?.length) {
    items.push(...refs.adr_numbers.map((n) => `📄 ADR-${String(n).padStart(3, '0')}`));
  }
  if (refs.task_ids?.length) {
    items.push(...refs.task_ids.map((k) => `🔧 ${k}`));
  }
  if (refs.violation_ids?.length) {
    items.push(...refs.violation_ids.map((k) => `⚠️ ${k}`));
  }
  if (refs.kpi_names?.length) {
    items.push(...refs.kpi_names.map((m) => `📊 ${m}`));
  }
  if (items.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
      {items.map((label, i) => (
        <span
          key={i}
          className="rounded bg-muted px-2 py-1 font-mono text-muted-foreground"
        >
          {label}
        </span>
      ))}
    </div>
  );
}
