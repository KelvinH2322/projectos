'use server';

import { revalidatePath } from 'next/cache';
import {
  ensureDemoSeeded,
  getDemoService,
  getDemoStore,
  DEMO_FOUNDER,
  DEMO_PROJECT_ID,
} from '@/lib/messages/demo/seed';

export async function postMessageAction(
  channelName: string,
  formData: FormData
) {
  await ensureDemoSeeded();
  const content = String(formData.get('content') ?? '').trim();
  if (!content) return;

  const store = getDemoStore();
  const channel = await store.getChannelByName(DEMO_PROJECT_ID, channelName);
  if (!channel) {
    throw new Error(`Channel "${channelName}" not found`);
  }

  const service = getDemoService();
  await service.postMessage({
    projectId: DEMO_PROJECT_ID,
    channelId: channel.id,
    authorId: DEMO_FOUNDER.id,
    content,
  });

  revalidatePath(`/conversation/${channelName}`);
}
