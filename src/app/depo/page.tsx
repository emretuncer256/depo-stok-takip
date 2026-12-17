import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { CriticalCountBadge } from '@/components/CriticalCountBadge';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { KeeperWorkspace } from '@/components/keeper/KeeperWorkspace';
import { PwaInstallAndPushCard } from '@/components/pwa/PwaInstallAndPushCard';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function KeeperData({ itemsPromise }: { itemsPromise: ReturnType<typeof fetchItemsWithStock> }) {
  const items = await itemsPromise;
  return <KeeperWorkspace items={items} />;
}

export default async function KeeperPage() {
  const { profile } = await requireAuthenticatedUser();
  const itemsPromise = fetchItemsWithStock({ activeOnly: true });

  return (
    <AppShell
      profile={profile}
      subtitle="Stok Giriş / Çıkış"
      criticalCount={
        <Suspense fallback={null}>
          <CriticalCountBadge items={itemsPromise} />
        </Suspense>
      }
    >
      <div className="mx-auto w-full max-w-lg px-4 pt-3">
        <PwaInstallAndPushCard showPushControls={false} />
      </div>
      <Suspense fallback={<WorkspaceLoading label="Depo verileri yükleniyor" compact />}>
        <KeeperData itemsPromise={itemsPromise} />
      </Suspense>
    </AppShell>
  );
}
