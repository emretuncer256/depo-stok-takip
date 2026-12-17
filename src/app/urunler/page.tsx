import { Suspense } from 'react';
import { AppShell } from '@/components/AppShell';
import { ItemsCatalogWorkspace } from '@/components/items/ItemsCatalogWorkspace';
import { requireAuthenticatedUser } from '@/lib/auth';
import { fetchItemsWithStock } from '@/lib/data';

async function ItemsCatalogContent() {
  const { profile } = await requireAuthenticatedUser();
  const items = await fetchItemsWithStock({ activeOnly: false });
  const criticalCount = items.filter(
    (i) => i.is_active && i.status === 'red'
  ).length;

  return (
    <AppShell
      profile={profile}
      subtitle="Ürün Yönetimi"
      criticalCount={criticalCount}
    >
      <ItemsCatalogWorkspace items={items} />
    </AppShell>
  );
}

export default function ItemsCatalogPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Ürünler yükleniyor...
          </p>
        </main>
      }
    >
      <ItemsCatalogContent />
    </Suspense>
  );
}
