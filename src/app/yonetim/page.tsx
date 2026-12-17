import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { ManagerWorkspace } from '@/components/manager/ManagerWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function ManagerContent() {
  const { profile } = await requireAuthenticatedUser();
  const items = await fetchItemsWithStock({ activeOnly: false });
  const criticalCount = items.filter(
    (i) => i.is_active && i.status === 'red'
  ).length;

  return (
    <AppShell
      profile={profile}
      subtitle="Durum Özeti & Sipariş"
      criticalCount={criticalCount}
    >
      <ManagerWorkspace
        items={items}
        isManagerRole={profile.role === 'manager'}
      />
    </AppShell>
  );
}

export default function ManagerPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Özet yükleniyor...
          </p>
        </main>
      }
    >
      <ManagerContent />
    </Suspense>
  );
}
