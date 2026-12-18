'use client';

import { useState } from 'react';
import {
  recordMovementAction,
  recordMovementBatchAction,
} from '@/app/actions/keeper';
import { MovementSheet } from '@/components/keeper/MovementSheet';
import { BatchMovementSheet } from '@/components/keeper/BatchMovementSheet';
import { SupplySheet } from '@/components/keeper/SupplySheet';
import { StatusBadge } from '@/components/StatusBadge';
import { formatQty, STOCK_KIND_LABELS } from '@/lib/stock';
import type { ItemWithStock, MovementType } from '@/lib/types';

interface KeeperWorkspaceProps {
  items: ItemWithStock[];
}

type FilterMode = 'all' | 'low' | 'liquid' | 'standard';

export function KeeperWorkspace({ items }: KeeperWorkspaceProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<{
    item: ItemWithStock;
    type: MovementType;
  } | null>(null);
  const [showBatchSheet, setShowBatchSheet] = useState(false);
  const [supplyItem, setSupplyItem] = useState<ItemWithStock | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name
      .toLocaleLowerCase('tr')
      .includes(search.trim().toLocaleLowerCase('tr'));
    if (!matchesSearch) return false;

    if (filter === 'low') return item.status !== 'green' && item.incoming_status === 'none';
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
    }
    return res;
  }

  async function handleBatchRecord(payload: {
    type: 'in' | 'out';
    entries: { itemId: string; amount: number }[];
    note?: string;
  }) {
    const res = await recordMovementBatchAction(payload);
    if (res.ok) {
      showToast(`${payload.entries.length} malzemenin toplu işlemi kaydedildi.`);
    }
    return res;
  }

  const filterChips: { id: FilterMode; label: string }[] = [
    { id: 'all', label: `Tümü (${items.length})` },
    {
      id: 'low',
      label: `Düşük (${items.filter((i) => i.status !== 'green' && i.incoming_status === 'none').length})`,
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
        placeholder="Malzeme ara (ör. sabun, peçete)..."
        aria-label="Malzeme ara"
        className="min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500"
      />

      <button
        type="button"
        onClick={() => setShowBatchSheet(true)}
        className="min-h-12 w-full rounded-2xl border border-teal-800 bg-teal-50 px-4 text-sm font-bold text-teal-950 active:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-100"
      >
        Toplu Giriş / Kullanım
      </button>

      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-0.5">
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
        <button
          type="button"
          onClick={() =>
            setViewMode((mode) => (mode === 'list' ? 'grid' : 'list'))
          }
          aria-label={
            viewMode === 'list'
              ? 'Izgara görünümüne geç'
              : 'Liste görünümüne geç'
          }
          aria-pressed={viewMode === 'grid'}
          title={viewMode === 'list' ? 'Izgara görünümü' : 'Liste görünümü'}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:focus-visible:outline-teal-300"
        >
          {viewMode === 'list' ? (
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
            </svg>
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path strokeLinecap="round" d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4" cy="6" r=".75" fill="currentColor" />
              <circle cx="4" cy="12" r=".75" fill="currentColor" />
              <circle cx="4" cy="18" r=".75" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Eşleşen aktif malzeme bulunamadı.
        </div>
      ) : (
        <div
          className={
            viewMode === 'list'
              ? 'flex flex-col gap-3'
              : 'grid grid-cols-2 gap-2.5'
          }
        >
          {filteredItems.map((item) => {
            const targetScale = Math.max(item.yellow_threshold * 1.5, 1);
            const fillPct = Math.min(
              100,
              Math.max(0, Math.round((item.current_stock / targetScale) * 100))
            );
            const barColor =
              item.incoming_status === 'ordered'
                ? 'bg-sky-500'
                : item.status === 'red'
                ? 'bg-red-600 dark:bg-red-500'
                : item.status === 'yellow'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600 dark:bg-emerald-500';

            return (
              <article
                key={item.id}
                className={`rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900 ${
                  viewMode === 'list' ? 'p-4' : 'flex h-full flex-col p-3'
                }`}
              >
                <div
                  className={`flex items-start justify-between gap-3 ${
                    viewMode === 'grid' ? 'flex-col' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.incoming_status === 'ordered' ? (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-950 dark:bg-sky-950 dark:text-sky-200">Sipariş verildi</span>
                      ) : <StatusBadge status={item.status} />}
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
                    <h2
                      className={`mt-1.5 font-bold leading-snug text-stone-900 dark:text-stone-50 ${
                        viewMode === 'grid'
                          ? 'line-clamp-2 min-h-10 text-sm'
                          : 'text-base'
                      }`}
                    >
                      {item.name}
                    </h2>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`font-black leading-none tracking-tight text-stone-950 dark:text-stone-50 ${
                        viewMode === 'grid' ? 'text-xl' : 'text-2xl'
                      }`}
                    >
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

                <div
                  className={`grid grid-cols-2 gap-2.5 ${
                    viewMode === 'grid' ? 'mt-auto pt-3' : 'mt-3.5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSheetState({ item, type: 'in' })}
                    className={`min-h-12 rounded-xl bg-teal-800 text-sm font-bold text-white shadow-xs active:bg-teal-900 dark:bg-teal-700 dark:active:bg-teal-800 ${viewMode === 'grid' ? 'px-1.5 text-xs' : 'px-4'}`}
                  >
                    + Giriş
                  </button>
                  <button
                    type="button"
                    disabled={item.current_stock <= 0}
                    onClick={() => setSheetState({ item, type: 'out' })}
                    className={`min-h-12 rounded-xl border border-amber-300 bg-amber-50 text-sm font-bold text-amber-950 active:bg-amber-100 disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-400 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:disabled:border-stone-800 dark:disabled:bg-stone-800/50 dark:disabled:text-stone-600 ${viewMode === 'grid' ? 'px-1 text-xs' : 'px-4'}`}
                  >
                    − Kullanım
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSupplyItem(item)}
                  className="mt-2 min-h-10 w-full rounded-xl border border-sky-200 bg-sky-50 px-2 text-xs font-bold text-sky-950 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200"
                >
                  {item.incoming_status === 'ordered' ? 'Tedarik geldi' : 'Sipariş işaretle'}
                </button>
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
      {showBatchSheet ? (
        <BatchMovementSheet
          items={items.filter((item) => item.is_active)}
          onClose={() => setShowBatchSheet(false)}
          onSubmit={handleBatchRecord}
        />
      ) : null}
      {supplyItem ? (
        <SupplySheet item={supplyItem} onClose={() => setSupplyItem(null)} onSaved={showToast} />
      ) : null}
    </div>
  );
}
