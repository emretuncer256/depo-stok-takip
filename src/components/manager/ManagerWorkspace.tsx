'use client';

import { useState } from 'react';
import { PwaInstallAndPushCard } from '@/components/pwa/PwaInstallAndPushCard';
import { StatusBadge } from '@/components/StatusBadge';
import {
  buildOrderListText,
  formatQty,
  STOCK_KIND_LABELS,
} from '@/lib/stock';
import type { ItemWithStock, StockStatus } from '@/lib/types';

interface ManagerWorkspaceProps {
  items: ItemWithStock[];
  isManagerRole: boolean;
}

const GROUP_META: {
  status: StockStatus;
  title: string;
  headerClass: string;
}[] = [
  {
    status: 'red',
    title: 'Kritik',
    headerClass: 'text-red-900 dark:text-red-300',
  },
  {
    status: 'yellow',
    title: 'Azalıyor',
    headerClass: 'text-amber-950 dark:text-amber-300',
  },
  {
    status: 'green',
    title: 'Yeterli',
    headerClass: 'text-emerald-950 dark:text-emerald-300',
  },
];

function formatDaysLeft(item: ItemWithStock): string {
  if (item.current_stock <= 0) return 'Tükendi';
  if (item.days_left === null) return 'Tüketim verisi yok';
  if (item.days_left < 1) return '< 1 gün';
  return `~${formatQty(item.days_left)} gün`;
}

export function ManagerWorkspace({
  items,
  isManagerRole,
}: ManagerWorkspaceProps) {
  const [orderPreviewText, setOrderPreviewText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeItems = items.filter((i) => i.is_active);
  const redCount = activeItems.filter((i) => i.status === 'red').length;
  const yellowCount = activeItems.filter((i) => i.status === 'yellow').length;
  const greenCount = activeItems.filter((i) => i.status === 'green').length;

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3000);
  }

  async function handleShareOrderList() {
    const text = buildOrderListText(activeItems);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Yurt Depo Sipariş Listesi',
          text,
        });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast('Sipariş listesi panoya kopyalandı.');
    } catch {
      // Clipboard may be blocked on non-HTTPS; preview modal still lets user copy
    }
    setOrderPreviewText(text);
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-4">
      <PwaInstallAndPushCard showPushControls={isManagerRole} />

      {toast ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
        >
          {toast}
        </div>
      ) : null}

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-center dark:border-red-900/70 dark:bg-red-950/50">
          <div className="text-2xl font-black text-red-900 dark:text-red-200">
            {redCount}
          </div>
          <div className="text-xs font-bold text-red-800 dark:text-red-300">
            Kritik
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-center dark:border-amber-900/70 dark:bg-amber-950/50">
          <div className="text-2xl font-black text-amber-950 dark:text-amber-200">
            {yellowCount}
          </div>
          <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
            Azalıyor
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center dark:border-emerald-900/70 dark:bg-emerald-950/50">
          <div className="text-2xl font-black text-emerald-950 dark:text-emerald-200">
            {greenCount}
          </div>
          <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
            Yeterli
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleShareOrderList}
        className="min-h-13 w-full rounded-2xl bg-teal-800 px-5 text-base font-bold text-white shadow-sm active:bg-teal-900 dark:bg-teal-700"
      >
        Sipariş Listesi Paylaş ({redCount + yellowCount})
      </button>

      {activeItems.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Henüz aktif ürün yok. Alt menüden &ldquo;Ürünler&rdquo; sekmesine
          geçerek ürün ekleyebilirsiniz.
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {GROUP_META.map((group) => {
            const groupItems = activeItems.filter(
              (i) => i.status === group.status
            );
            if (groupItems.length === 0) return null;

            return (
              <section key={group.status} className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={group.status} />
                    <h2
                      className={`text-sm font-extrabold uppercase tracking-wide ${group.headerClass}`}
                    >
                      {group.title} ({groupItems.length})
                    </h2>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {groupItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold text-stone-900 dark:text-stone-50">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                          {STOCK_KIND_LABELS[item.stock_kind]} · Eşik:{' '}
                          {formatQty(item.red_threshold)} /{' '}
                          {formatQty(item.yellow_threshold)} {item.unit}
                          {item.avg_daily_usage > 0
                            ? ` · Ort. ${formatQty(item.avg_daily_usage)}/gün`
                            : ''}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-lg font-black text-stone-950 dark:text-stone-50">
                          {formatQty(item.current_stock)} {item.unit}
                        </div>
                        <div
                          className={`text-xs font-bold ${
                            item.status === 'red'
                              ? 'text-red-700 dark:text-red-300'
                              : item.status === 'yellow'
                                ? 'text-amber-800 dark:text-amber-300'
                                : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {formatDaysLeft(item)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {orderPreviewText !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-list-title"
        >
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border dark:border-stone-800 dark:bg-stone-900 sm:rounded-3xl">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="order-list-title"
                className="text-lg font-bold text-stone-900 dark:text-stone-50"
              >
                Sipariş Listesi
              </h2>
              <button
                type="button"
                onClick={() => setOrderPreviewText(null)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 font-bold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                ✕
              </button>
            </div>
            <pre className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-stone-200 bg-stone-50 p-4 font-sans text-sm text-stone-900 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100">
              {orderPreviewText}
            </pre>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(orderPreviewText);
                  showToast('Sipariş listesi panoya kopyalandı.');
                } catch {
                  // Ignore clipboard failures
                }
                setOrderPreviewText(null);
              }}
              className="mt-4 min-h-12 w-full rounded-xl bg-teal-800 px-4 text-sm font-bold text-white active:bg-teal-900 dark:bg-teal-700"
            >
              Kopyala ve Kapat
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
