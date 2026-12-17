import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { KeeperWorkspace } from '@/components/keeper/KeeperWorkspace';
import { PwaInstallAndPushCard } from '@/components/pwa/PwaInstallAndPushCard';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function KeeperContent() {
  const { profile } = await requireAuthenticatedUser();
  const items = await fetchItemsWithStock({ activeOnly: true });
  const criticalCount = items.filter((i) => i.status === 'red').length;

  return (
    <AppShell
      profile={profile}
      subtitle="Stok Giriş / Çıkış"
      criticalCount={criticalCount}
    >
      <div className="mx-auto w-full max-w-lg px-4 pt-3">
        <PwaInstallAndPushCard showPushControls={false} />
      </div>
      <KeeperWorkspace items={items} />
    </AppShell>
  );
}

export default function KeeperPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Depo yükleniyor...
          </p>
        </main>
      }
    >
      <KeeperContent />
    </Suspense>
  );
}
