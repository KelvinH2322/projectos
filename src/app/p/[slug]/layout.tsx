import { notFound } from 'next/navigation';
import { getProjectStore } from '@/lib/project/demo-seed';
import { ProjectHeader } from '@/components/project/ProjectHeader';
import { AppHeader } from '@/components/AppHeader';

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function ProjectLayout({ children, params }: LayoutProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const phases = await store.listPhases(project.id);
  const currentPhase = phases.find((p) => p.id === project.currentPhaseId);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activeProjectSlug={slug} />
      <ProjectHeader project={project} currentPhase={currentPhase} />
      {children}
    </div>
  );
}
