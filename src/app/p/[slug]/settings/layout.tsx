import { TabNav } from '@/components/project/TabNav';

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function SettingsLayout({ children, params }: LayoutProps) {
  const { slug } = await params;
  return (
    <>
      {/* Note: TabNav from project layout shows "Dashboard..." tabs.
          Settings is intentionally outside the main TabNav for visual separation. */}
      <div className="border-b bg-muted/30 px-6 py-3 text-sm">
        <a href={`/p/${slug}/dashboard`} className="text-muted-foreground hover:underline">
          ← Back to project
        </a>
      </div>
      <div className="flex min-h-[calc(100vh-120px)]">{children}</div>
    </>
  );
}
