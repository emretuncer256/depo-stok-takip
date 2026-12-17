import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { MovementsWorkspace } from '@/components/movements/MovementsWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchRecentMovements } from '@/lib/data';

async function MovementsData() {
  const movements = await fetchRecentMovements(60);
  return <MovementsWorkspace movements={movements} />;
}

export default async function MovementsPage() {
  const { profile } = await requireAuthenticatedUser();

  return (
    <AppShell profile={profile} subtitle="Son Hareketler">
      <Suspense fallback={<WorkspaceLoading label="Hareketler yükleniyor" compact />}>
        <MovementsData />
      </Suspense>
    </AppShell>
  );
}
