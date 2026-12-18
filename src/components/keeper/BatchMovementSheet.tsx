'use client';

import { useMemo, useState } from 'react';
import { formatQty } from '@/lib/stock';
import type { ItemWithStock } from '@/lib/types';

const LIQUID_PRESETS = [
  { label: 'Yarım', value: 0.5 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '5', value: 5 },
];

interface BatchMovementSheetProps {
  items: ItemWithStock[];
  onClose: () => void;
  onSubmit: (payload: {
    type: 'in' | 'out';
    entries: { itemId: string; amount: number }[];
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function BatchMovementSheet({
  items,
  onClose,
  onSubmit,
}: BatchMovementSheetProps) {
  const [type, setType] = useState<'in' | 'out'>('in');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('tr');
    return items.filter((item) =>
      item.name.toLocaleLowerCase('tr').includes(normalizedSearch)
    );
  }, [items, search]);

  const entries = Object.entries(quantities)
    .map(([itemId, value]) => ({
      itemId,
      amount: Number(value.replace(',', '.')),
    }))
    .filter((entry) => Number.isFinite(entry.amount) && entry.amount > 0);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (entries.length === 0) {
      setError('En az bir malzeme için miktar girin.');
      return;
    }

    const overdrawn = entries.find((entry) => {
      const item = items.find((candidate) => candidate.id === entry.itemId);
      return type === 'out' && entry.amount > (item?.current_stock ?? 0);
    });
    if (overdrawn) {
      const item = items.find((candidate) => candidate.id === overdrawn.itemId);
      setError(`${item?.name ?? 'Malzeme'} için çıkış miktarı stoktan fazla.`);
      return;
    }

    setError(null);
    setIsSaving(true);
    const result = await onSubmit({ type, entries, note });
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error ?? 'Toplu işlem kaydedilemedi.');
      return;
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-movement-title"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border dark:border-stone-800 dark:bg-stone-900 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="batch-movement-title"
              className="text-lg font-bold text-stone-900 dark:text-stone-50"
            >
              Toplu stok işlemi
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              Girilen malzemeler tek seferde kaydedilir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-lg font-bold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            ×
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
          {(['in', 'out'] as const).map((movementType) => (
            <button
              key={movementType}
              type="button"
              aria-pressed={type === movementType}
              onClick={() => {
                setType(movementType);
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-bold ${
                type === movementType
                  ? movementType === 'in'
                    ? 'bg-teal-800 text-white dark:bg-teal-700'
                    : 'bg-amber-600 text-white'
                  : 'text-stone-700 dark:text-stone-300'
              }`}
            >
              {movementType === 'in' ? '+ Giriş' : '− Kullanım'}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Malzemelerde ara..."
          aria-label="Toplu işlem için malzeme ara"
          className="mt-3 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />

        <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-stone-200 p-3 dark:border-stone-700"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    {item.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-500 dark:text-stone-400">
                    Stok: {formatQty(item.current_stock)} {item.unit}
                    {item.incoming_status !== 'none' ? ' · Tedarik bekleniyor' : ''}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <label className="sr-only" htmlFor={`batch-qty-${item.id}`}>
                    {item.name} için {type === 'in' ? 'giriş' : 'kullanım'} miktarı
                  </label>
                <input
                  id={`batch-qty-${item.id}`}
                  type="text"
                  inputMode="decimal"
                  value={quantities[item.id] ?? ''}
                  onChange={(event) => {
                    setQuantities((current) => ({
                      ...current,
                      [item.id]: event.target.value,
                    }));
                    setError(null);
                  }}
                  placeholder="—"
                  className="min-h-11 w-24 rounded-lg border border-stone-300 bg-white px-2 text-right text-base font-bold text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                />
                <span className="w-10 text-xs text-stone-500 dark:text-stone-400">
                  {item.unit}
                </span>
                </span>
              </div>
              {type === 'in' && item.stock_kind === 'liquid' ? (
                <div className="mt-2 grid grid-cols-4 gap-1.5" aria-label={`${item.name} hazır giriş miktarları`}>
                  {LIQUID_PRESETS.map((preset) => {
                    const selected = Number((quantities[item.id] ?? '').replace(',', '.')) === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setQuantities((current) => ({ ...current, [item.id]: String(preset.value) }));
                          setError(null);
                        }}
                        className={`min-h-10 rounded-lg border text-xs font-bold ${
                          selected
                            ? 'border-cyan-800 bg-cyan-800 text-white dark:border-cyan-500 dark:bg-cyan-600'
                            : 'border-cyan-200 bg-cyan-50 text-cyan-950 active:bg-cyan-100 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-100'
                        }`}
                      >
                        {preset.label === 'Yarım' ? '½' : `${preset.value} ${item.unit}`}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ))}
          {filteredItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
              Eşleşen malzeme yok.
            </p>
          ) : null}
        </div>

        <label className="mt-3 flex flex-col gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300">
          Ortak not (isteğe bağlı)
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Örn. 1. kat günlük kullanım"
            className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
        </label>

        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSaving || entries.length === 0}
          className="mt-3 min-h-12 w-full rounded-xl bg-teal-800 px-4 text-sm font-bold text-white disabled:opacity-50 dark:bg-teal-700"
        >
          {isSaving ? 'Kaydediliyor...' : `Toplu Kaydet (${entries.length} malzeme)`}
        </button>
      </form>
    </div>
  );
}
