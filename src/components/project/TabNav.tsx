import Link from 'next/link';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊' },
  { key: 'tasks', label: 'Tasks', icon: '🗂️' },
  { key: 'decisions', label: 'Decisions', icon: '⚖️' },
  { key: 'knowledge', label: 'Knowledge', icon: '📚' },
  { key: 'timeline', label: 'Timeline', icon: '📅' },
  { key: 'kpis', label: 'KPIs', icon: '📈' },
] as const;

interface TabNavProps {
  projectSlug: string;
  activeTab: (typeof TABS)[number]['key'];
}

export function TabNav({ projectSlug, activeTab }: TabNavProps) {
  return (
    <nav className="border-b bg-background">
      <ul className="flex gap-1 px-4 pt-2">
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <li key={tab.key}>
              <Link
                href={`/p/${projectSlug}/${tab.key}`}
                className={cn(
                  'inline-flex items-center gap-2 rounded-t-md border border-b-0 border-transparent px-3 py-2 text-sm transition-colors',
                  active
                    ? 'border-border bg-muted/40 font-medium'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
