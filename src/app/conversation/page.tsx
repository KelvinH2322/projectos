import { redirect } from 'next/navigation';
import {
  ensureDemoSeeded,
  getDemoStore,
  DEMO_PROJECT_ID,
} from '@/lib/messages/demo/seed';

export default async function ConversationIndex() {
  await ensureDemoSeeded();
  const store = getDemoStore();
  const channels = await store.listChannels(DEMO_PROJECT_ID);
  // Redirect to first channel (typically 'general')
  if (channels.length > 0) {
    redirect(`/conversation/${channels[0].name}`);
  }
  return (
    <main className="flex h-screen flex-col items-center justify-center bg-background p-6">
      <span className="text-5xl">💬</span>
      <h2 className="mt-4 text-xl font-bold">No channels yet</h2>
      <p className="mt-2 max-w-sm text-center text-sm text-muted-foreground">
        Channels are created automatically when projects are set up.
        Open a project to start conversations with your AI agents.
      </p>
    </main>
  );
}
