import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { DailyWorkspace } from '@/components/daily/DailyWorkspace';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchRecentMovements } from '@/lib/data';

async function DailyData() {
  const movements = await fetchRecentMovements(500);
  return <DailyWorkspace movements={movements} />;
}

export default async function DailyPage() {
  const { profile } = await requireAuthenticatedUser();
  return (
    <AppShell profile={profile} subtitle="Günlük İşlemler">
      <Suspense fallback={<WorkspaceLoading label="Günlük kayıtlar yükleniyor" compact />}>
        <DailyData />
      </Suspense>
    </AppShell>
  );
}
