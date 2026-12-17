import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { CriticalCountBadge } from '@/components/CriticalCountBadge';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { ManagerWorkspace } from '@/components/manager/ManagerWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function ManagerData({
  isManagerRole,
  itemsPromise,
}: {
  isManagerRole: boolean;
  itemsPromise: ReturnType<typeof fetchItemsWithStock>;
}) {
  const items = await itemsPromise;
  return <ManagerWorkspace items={items} isManagerRole={isManagerRole} />;
}

export default async function ManagerPage() {
  const { profile } = await requireAuthenticatedUser();
  const itemsPromise = fetchItemsWithStock({ activeOnly: false });

  return (
    <AppShell
      profile={profile}
      subtitle="Durum Özeti & Sipariş"
      criticalCount={
        <Suspense fallback={null}>
          <CriticalCountBadge items={itemsPromise} />
        </Suspense>
      }
    >
      <Suspense fallback={<WorkspaceLoading label="Özet verileri yükleniyor" compact />}>
        <ManagerData
          isManagerRole={profile.role === 'manager'}
          itemsPromise={itemsPromise}
        />
      </Suspense>
    </AppShell>
  );
}
