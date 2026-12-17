import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { MovementsWorkspace } from '@/components/movements/MovementsWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock, fetchRecentMovements } from '@/lib/data';

async function MovementsContent() {
  const { profile } = await requireAuthenticatedUser();
  const [items, movements] = await Promise.all([
    fetchItemsWithStock({ activeOnly: true }),
    fetchRecentMovements(60),
  ]);
  const criticalCount = items.filter((i) => i.status === 'red').length;

  return (
    <AppShell
      profile={profile}
      subtitle="Son Hareketler"
      criticalCount={criticalCount}
    >
      <MovementsWorkspace movements={movements} />
    </AppShell>
  );
}

export default function MovementsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Hareketler yükleniyor...
          </p>
        </main>
      }
    >
      <MovementsContent />
    </Suspense>
  );
}
