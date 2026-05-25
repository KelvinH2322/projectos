import Link from 'next/link';
import { cn } from '@/lib/utils';

const ITEMS = [
  { key: 'members', label: 'Members', icon: '👤' },
  { key: 'agents', label: 'Agents', icon: '🤖' },
  { key: 'roles', label: 'Roles', icon: '🎭' },
  { key: 'rules', label: 'Governance', icon: '⚖️' },
  { key: 'manifest', label: 'Manifest', icon: '📜' },
  { key: 'audit', label: 'Audit Log', icon: '🔍' },
] as const;

interface Props {
  projectSlug: string;
  active: (typeof ITEMS)[number]['key'];
}

export function SettingsNav({ projectSlug, active }: Props) {
  return (
    <nav className="w-56 flex-shrink-0 border-r bg-background p-4">
      <h2 className="mb-2 px-2 text-xs font-semibold uppercase text-muted-foreground">
        Settings
      </h2>
      <ul className="flex flex-col gap-0.5">
        {ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <li key={item.key}>
              <Link
                href={`/p/${projectSlug}/settings/${item.key}`}
                className={cn(
                  'flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted',
                  isActive && 'bg-muted font-medium'
                )}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
