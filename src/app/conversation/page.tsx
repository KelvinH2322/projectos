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
    <main className="flex h-screen items-center justify-center">
      <p className="text-muted-foreground">No channels yet.</p>
    </main>
  );
}
