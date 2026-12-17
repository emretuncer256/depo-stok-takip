'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { recordMovementAction } from '@/app/actions/keeper';
import { MovementSheet } from '@/components/keeper/MovementSheet';
import { StatusBadge } from '@/components/StatusBadge';
import { formatQty, STOCK_KIND_LABELS } from '@/lib/stock';
import type { ItemWithStock, MovementType } from '@/lib/types';

interface KeeperWorkspaceProps {
  items: ItemWithStock[];
}

type FilterMode = 'all' | 'low' | 'liquid' | 'standard';

export function KeeperWorkspace({ items }: KeeperWorkspaceProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<{
    item: ItemWithStock;
    type: MovementType;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name
      .toLocaleLowerCase('tr')
      .includes(search.trim().toLocaleLowerCase('tr'));
    if (!matchesSearch) return false;

    if (filter === 'low') return item.status !== 'green';
    if (filter === 'liquid') return item.stock_kind === 'liquid';
    if (filter === 'standard') return item.stock_kind === 'standard';
    return true;
  });

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3000);
  }

  async function handleRecord(payload: {
    itemId: string;
    type: MovementType;
    amount: number;
    adjustDirection?: 'add' | 'remove';
    note?: string;
  }) {
    const res = await recordMovementAction(payload);
    if (res.ok) {
      showToast('Stok hareketi kaydedildi.');
      router.refresh();
    }
    return res;
  }

  const filterChips: { id: FilterMode; label: string }[] = [
    { id: 'all', label: `Tümü (${items.length})` },
    {
      id: 'low',
      label: `Düşük (${items.filter((i) => i.status !== 'green').length})`,
    },
    { id: 'liquid', label: 'Sıvı' },
    { id: 'standard', label: 'Adet / Koli' },
  ];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pt-4">
      {toast ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
        >
          {toast}
        </div>
      ) : null}

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Ürün ara (ör. sabun, peçete)..."
        aria-label="Ürün ara"
        className="min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500"
      />

      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {filterChips.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`min-h-10 shrink-0 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                active
                  ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                  : 'border-stone-300 bg-white text-stone-700 active:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Eşleşen aktif ürün bulunamadı.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredItems.map((item) => {
            const targetScale = Math.max(item.yellow_threshold * 1.5, 1);
            const fillPct = Math.min(
              100,
              Math.max(0, Math.round((item.current_stock / targetScale) * 100))
            );
            const barColor =
              item.status === 'red'
                ? 'bg-red-600 dark:bg-red-500'
                : item.status === 'yellow'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600 dark:bg-emerald-500';

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={item.status} />
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.stock_kind === 'liquid'
                            ? 'bg-cyan-100 text-cyan-950 dark:bg-cyan-950/70 dark:text-cyan-200'
                            : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                        }`}
                      >
                        {STOCK_KIND_LABELS[item.stock_kind]}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold leading-snug text-stone-900 dark:text-stone-50">
                      {item.name}
                    </h2>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-2xl font-black leading-none tracking-tight text-stone-950 dark:text-stone-50">
                      {formatQty(item.current_stock)}
                    </div>
                    <div className="mt-1 text-xs font-bold uppercase text-stone-500 dark:text-stone-400">
                      {item.unit}
                    </div>
                  </div>
                </div>

                {/* Visual Level Bar */}
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSheetState({ item, type: 'in' })}
                    className="min-h-12 rounded-xl bg-teal-800 px-4 text-sm font-bold text-white shadow-xs active:bg-teal-900 dark:bg-teal-700 dark:active:bg-teal-800"
                  >
                    + Giriş
                  </button>
                  <button
                    type="button"
                    disabled={item.current_stock <= 0}
                    onClick={() => setSheetState({ item, type: 'out' })}
                    className="min-h-12 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 active:bg-amber-100 disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-400 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:disabled:border-stone-800 dark:disabled:bg-stone-800/50 dark:disabled:text-stone-600"
                  >
                    − Kullanım
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {sheetState ? (
        <MovementSheet
          item={sheetState.item}
          initialType={sheetState.type}
          onClose={() => setSheetState(null)}
          onSubmit={handleRecord}
        />
      ) : null}
    </div>
  );
}
