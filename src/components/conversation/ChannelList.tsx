import Link from 'next/link';
import type { Channel } from '@/lib/messages/store';
import { cn } from '@/lib/utils';

interface ChannelListProps {
  channels: Channel[];
  activeChannelName?: string;
}

export function ChannelList({
  channels,
  activeChannelName,
}: ChannelListProps) {
  return (
    <nav className="flex w-60 flex-col border-r bg-muted/30 p-3">
      <h2 className="mb-2 px-2 text-xs font-semibold uppercase text-muted-foreground">
        Channels
      </h2>
      <ul className="flex flex-col gap-0.5">
        {channels.map((ch) => {
          const isActive = ch.name === activeChannelName;
          return (
            <li key={ch.id}>
              <Link
                href={`/conversation/${ch.name}`}
                className={cn(
                  'flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted',
                  isActive && 'bg-muted font-medium'
                )}
              >
                <span className="text-muted-foreground">#</span>
                <span>{ch.name}</span>
                {ch.type === 'role' && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    🤖
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
