import type { ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { BottomNav } from '@/components/BottomNav';
import type { Profile } from '@/lib/types';

interface AppShellProps {
  profile: Profile;
  subtitle: string;
  criticalCount: number;
  children: ReactNode;
}

export function AppShell({
  profile,
  subtitle,
  criticalCount,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-stone-100 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <AppHeader
        userName={profile.name}
        role={profile.role}
        subtitle={subtitle}
      />
      <main className="pb-24">{children}</main>
      <BottomNav criticalCount={criticalCount} />
    </div>
  );
}
