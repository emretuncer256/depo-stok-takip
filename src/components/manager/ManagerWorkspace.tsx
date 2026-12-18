'use client';

import { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import {
  buildStockShareText,
  formatQty,
  STOCK_KIND_LABELS,
} from '@/lib/stock';
import type { ItemWithStock, StockStatus } from '@/lib/types';

interface ManagerWorkspaceProps {
  items: ItemWithStock[];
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
}: ManagerWorkspaceProps) {
  const [orderPreviewText, setOrderPreviewText] = useState<string | null>(null);
  const [shareOptions, setShareOptions] = useState({
    red: true,
    yellow: true,
    green: false,
    stock: true,
    thresholds: false,
    daysLeft: false,
    incoming: true,
  });
  const [toast, setToast] = useState<string | null>(null);

  const activeItems = items.filter((i) => i.is_active);
  const alertItems = activeItems.filter((item) => item.incoming_status === 'none');
  const incomingItems = activeItems.filter((item) => item.incoming_status !== 'none');
  const redCount = alertItems.filter((i) => i.status === 'red').length;
  const yellowCount = alertItems.filter((i) => i.status === 'yellow').length;
  const greenCount = alertItems.filter((i) => i.status === 'green').length;

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3000);
  }

  function handlePrepareShare() {
    setOrderPreviewText(createShareText(shareOptions));
  }

  function createShareText(options: typeof shareOptions) {
    return buildStockShareText(activeItems, {
      statuses: [
        ...(options.red ? ['red' as const] : []),
        ...(options.yellow ? ['yellow' as const] : []),
        ...(options.green ? ['green' as const] : []),
      ],
      includeStock: options.stock,
      includeThresholds: options.thresholds,
      includeDaysLeft: options.daysLeft,
      includeIncoming: options.incoming,
    });
  }

  function changeShareOption(key: keyof typeof shareOptions, checked: boolean) {
    const next = { ...shareOptions, [key]: checked };
    setShareOptions(next);
    if (orderPreviewText !== null) setOrderPreviewText(createShareText(next));
  }

  function handleWhatsAppShare() {
    if (!orderPreviewText) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(orderPreviewText)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setOrderPreviewText(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-4">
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
        onClick={handlePrepareShare}
        className="min-h-13 w-full rounded-2xl bg-teal-800 px-5 text-base font-bold text-white shadow-sm active:bg-teal-900 dark:bg-teal-700"
      >
        Stok Durumunu Paylaş
      </button>

      {activeItems.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Henüz aktif ürün yok. Alt menüden &ldquo;Ürünler&rdquo; sekmesine
          geçerek ürün ekleyebilirsiniz.
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {GROUP_META.map((group) => {
            const groupItems = alertItems.filter(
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

      {incomingItems.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-extrabold text-sky-900 dark:text-sky-200">
            Tedarik bekleniyor ({incomingItems.length})
          </h2>
          {incomingItems.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 dark:border-sky-900 dark:bg-sky-950/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs text-sky-950 dark:text-sky-200">
                    {item.incoming_status === 'ordered' ? 'Sipariş verildi' : 'Temin edildi'}
                    {item.incoming_qty !== null
                      ? ` · Beklenen ${formatQty(item.incoming_qty)} ${item.unit}`
                      : ''}
                    {item.incoming_expected_date
                      ? ` · ${new Date(`${item.incoming_expected_date}T12:00:00`).toLocaleDateString('tr-TR')}`
                      : ''}
                  </p>
                  {item.incoming_note ? (
                    <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                      {item.incoming_note}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-right text-sm font-bold text-stone-800 dark:text-stone-200">
                  {formatQty(item.current_stock)} {item.unit}
                  <span className="block text-[11px] font-medium text-stone-500 dark:text-stone-400">
                    mevcut stok
                  </span>
                </p>
              </div>
            </article>
          ))}
        </section>
      ) : null}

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
                Stok mesajı
              </h2>
              <button
                type="button"
                onClick={() => setOrderPreviewText(null)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 font-bold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {([
                ['red', 'Kırmızı ürünler'],
                ['yellow', 'Sarı ürünler'],
                ['green', 'Yeterli stok'],
                ['stock', 'Mevcut miktar'],
                ['thresholds', 'Uyarı eşikleri'],
                ['daysLeft', 'Tahmini kalan gün'],
                ['incoming', 'Tedarik bilgisi'],
              ] as const).map(([key, label]) => (
                <label
                  key={key}
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:text-stone-300"
                >
                  <input
                    type="checkbox"
                    checked={shareOptions[key]}
                    onChange={(event) => changeShareOption(key, event.target.checked)}
                    className="h-4 w-4 accent-teal-800"
                  />
                  {label}
                </label>
              ))}
            </div>
            <pre className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-stone-200 bg-stone-50 p-4 font-sans text-sm text-stone-900 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100">
              {orderPreviewText}
            </pre>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(orderPreviewText);
                    showToast('Mesaj panoya kopyalandı.');
                  } catch {
                    showToast('Mesaj kopyalanamadı.');
                  }
                }}
                className="min-h-12 rounded-xl border border-stone-300 bg-stone-50 px-3 text-xs font-bold text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                Metni Kopyala
              </button>
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="min-h-12 rounded-xl bg-[#25D366] px-3 text-xs font-bold text-[#073B1A]"
              >
                WhatsApp&apos;ta Gönder
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
