import { notFound } from 'next/navigation';
import {
  ensureDemoSeeded,
  getDemoStore,
  DEMO_PROJECT_ID,
  DEMO_PARTICIPANTS,
} from '@/lib/messages/demo/seed';
import { ChannelList } from '@/components/conversation/ChannelList';
import { MessageList } from '@/components/conversation/MessageList';
import { MessageComposer } from '@/components/conversation/MessageComposer';
import { postMessageAction } from '../actions';

interface PageProps {
  params: Promise<{ channel: string }>;
}

export default async function ChannelPage({ params }: PageProps) {
  await ensureDemoSeeded();
  const { channel: channelName } = await params;
  const store = getDemoStore();

  const channel = await store.getChannelByName(DEMO_PROJECT_ID, channelName);
  if (!channel) notFound();

  const channels = await store.listChannels(DEMO_PROJECT_ID);
  const messages = await store.listMessages({ channelId: channel.id });

  const authorLookup = new Map(
    DEMO_PARTICIPANTS.map((p) => [
      p.id,
      { displayName: p.displayName, isAgent: p.displayName.includes('(') },
    ])
  );

  async function bound(formData: FormData) {
    'use server';
    await postMessageAction(channelName, formData);
  }

  return (
    <main className="flex h-screen w-full">
      <ChannelList channels={channels} activeChannelName={channelName} />
      <section className="flex flex-1 flex-col">
        <header className="flex items-center gap-3 border-b bg-background px-6 py-3">
          <h1 className="text-lg font-semibold">#{channel.name}</h1>
          {channel.description && (
            <p className="text-sm text-muted-foreground">{channel.description}</p>
          )}
        </header>
        <div className="flex-1 overflow-y-auto bg-muted/10">
          <MessageList messages={messages} authorLookup={authorLookup} />
        </div>
        <MessageComposer channelName={channelName} postAction={bound} />
      </section>
    </main>
  );
}
