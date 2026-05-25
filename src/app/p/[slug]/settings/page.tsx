import { redirect } from 'next/navigation';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function SettingsIndex({ params }: PageProps) {
  const { slug } = await params;
  redirect(`/p/${slug}/settings/members`);
}
