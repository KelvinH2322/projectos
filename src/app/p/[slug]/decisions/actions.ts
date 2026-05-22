'use server';

import { revalidatePath } from 'next/cache';
import { getProjectStore } from '@/lib/project/demo-seed';

export async function voteOnDecision(
  slug: string,
  adrNumber: number,
  formData: FormData
) {
  const vote = String(formData.get('vote')) as 'approve' | 'reject' | 'abstain';
  const comment = String(formData.get('comment') ?? '').trim() || undefined;

  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) throw new Error('project not found');

  // For demo: voter = "Khoa" (human admin). In real app: NextAuth session.user
  await store.updateDecisionVote(
    project.id,
    adrNumber,
    'Khoa',
    vote,
    comment
  );

  revalidatePath(`/p/${slug}/decisions`);
}
