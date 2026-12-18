'use client';

import { useState } from 'react';
import {
  deleteItemAction,
  saveItemAction,
  type SaveItemInput,
} from '@/app/actions/manager';
import { ItemFormSheet } from '@/components/manager/ItemFormSheet';
import { formatQty, STOCK_KIND_LABELS } from '@/lib/stock';
import type { ItemWithStock } from '@/lib/types';

interface ItemsCatalogWorkspaceProps {
  items: ItemWithStock[];
}

export function ItemsCatalogWorkspace({ items }: ItemsCatalogWorkspaceProps) {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [editingItem, setEditingItem] = useState<ItemWithStock | null | undefined>(
    undefined
  );
  const [toast, setToast] = useState<string | null>(null);

  const filtered = items.filter((item) =>
    item.name.toLocaleLowerCase('tr').includes(search.trim().toLocaleLowerCase('tr'))
  );

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3000);
  }

  async function handleSave(input: SaveItemInput) {
    const res = await saveItemAction(input);
    if (res.ok) {
      showToast(input.id ? 'Ürün güncellendi.' : 'Yeni ürün eklendi.');
    }
    return res;
  }

  async function handleDelete(itemId: string) {
    const res = await deleteItemAction(itemId);
    if (res.ok) {
      showToast('Ürün silindi.');
    }
    return res;
  }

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

      <button
        type="button"
        onClick={() => setEditingItem(null)}
        className="min-h-13 w-full rounded-2xl bg-teal-800 px-5 text-base font-bold text-white shadow-sm active:bg-teal-900 dark:bg-teal-700"
      >
        + Yeni Ürün Ekle
      </button>

      <div className="flex items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ürün ara..."
          aria-label="Ürün ara"
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500"
        />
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
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:focus-visible:outline-teal-300"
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

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Ürün bulunamadı.
        </div>
      ) : (
        <div
          className={
            viewMode === 'list'
              ? 'flex flex-col gap-2.5'
              : 'grid grid-cols-2 gap-2.5'
          }
        >
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border shadow-xs ${
                item.is_active
                  ? 'border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900'
                  : 'border-stone-200 bg-stone-50 opacity-70 dark:border-stone-800 dark:bg-stone-900/50'
              } ${
                viewMode === 'list'
                  ? 'flex items-center justify-between gap-3 p-3.5'
                  : 'flex h-full flex-col gap-3 p-3'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {STOCK_KIND_LABELS[item.stock_kind]}
                  </span>
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-900 dark:bg-teal-950/70 dark:text-teal-200">
                    Stok: {formatQty(item.current_stock)} {item.unit}
                  </span>
                  {item.incoming_status !== 'none' ? (
                    <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-950 dark:bg-sky-950/70 dark:text-sky-200">
                      {item.incoming_status === 'ordered' ? 'Sipariş yolda' : 'Temin edildi'}
                      {item.incoming_qty !== null
                        ? ` · ${formatQty(item.incoming_qty)} ${item.unit}`
                        : ''}
                    </span>
                  ) : null}
                  {!item.is_active ? (
                    <span className="rounded-md bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-400">
                      Pasif
                    </span>
                  ) : null}
                </div>
                <p
                  className={`mt-1 font-bold text-stone-900 dark:text-stone-50 ${
                    viewMode === 'list'
                      ? 'truncate text-base'
                      : 'line-clamp-2 min-h-10 text-sm'
                  }`}
                >
                  {item.name}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  Sarı &lt; {formatQty(item.yellow_threshold)} · Kırmızı &lt;{' '}
                  {formatQty(item.red_threshold)} {item.unit}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditingItem(item)}
                className={`min-h-12 rounded-xl border border-stone-300 bg-stone-50 text-xs font-bold text-stone-900 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 ${
                  viewMode === 'list' ? 'shrink-0 px-4' : 'mt-auto w-full px-2'
                }`}
              >
                Düzenle
              </button>
            </div>
          ))}
        </div>
      )}

      {editingItem !== undefined ? (
        <ItemFormSheet
          item={editingItem}
          onClose={() => setEditingItem(undefined)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      ) : null}
    </div>
  );
}
