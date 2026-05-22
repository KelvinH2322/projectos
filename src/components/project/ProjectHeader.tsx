import type { ProjectSummary, Phase } from '@/lib/project/types';

interface ProjectHeaderProps {
  project: ProjectSummary;
  currentPhase?: Phase;
}

export function ProjectHeader({ project, currentPhase }: ProjectHeaderProps) {
  return (
    <header className="border-b bg-background px-6 py-4">
      <div className="flex items-center gap-3">
        <span className="text-2xl">{project.iconEmoji ?? '📁'}</span>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {project.name}
          </h1>
          {project.description && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {project.description}
            </p>
          )}
        </div>
        {currentPhase && (
          <div className="text-right">
            <p className="text-xs uppercase text-muted-foreground">Active phase</p>
            <p className="text-sm font-medium">{currentPhase.name}</p>
          </div>
        )}
      </div>
    </header>
  );
}
