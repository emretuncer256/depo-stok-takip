import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { CriticalCountBadge } from '@/components/CriticalCountBadge';
import { WorkspaceLoading } from '@/components/WorkspaceLoading';
import { ItemsCatalogWorkspace } from '@/components/items/ItemsCatalogWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function MaterialsData({ itemsPromise }: { itemsPromise: ReturnType<typeof fetchItemsWithStock> }) {
  const items = await itemsPromise;
  return <ItemsCatalogWorkspace items={items} />;
}

export default async function MaterialsPage() {
  const { profile } = await requireAuthenticatedUser();
  const itemsPromise = fetchItemsWithStock({ activeOnly: false });
  return (
    <AppShell
      profile={profile}
      subtitle="Malzeme Yönetimi"
      criticalCount={
        <Suspense fallback={null}>
          <CriticalCountBadge items={itemsPromise} />
        </Suspense>
      }
    >
      <Suspense fallback={<WorkspaceLoading label="Malzemeler yükleniyor" compact />}>
        <MaterialsData itemsPromise={itemsPromise} />
      </Suspense>
    </AppShell>
  );
}
