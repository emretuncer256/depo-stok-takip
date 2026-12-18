'use client';

import { useState } from 'react';
import { formatQty } from '@/lib/stock';
import type { ItemWithStock, MovementType } from '@/lib/types';

interface MovementSheetProps {
  item: ItemWithStock;
  initialType: MovementType;
  onClose: () => void;
  onSubmit: (payload: {
    itemId: string;
    type: MovementType;
    amount: number;
    adjustDirection?: 'add' | 'remove';
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const LIQUID_PRESETS = [
  { label: 'Yarım', value: 0.5 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '5', value: 5 },
];

const STANDARD_AMOUNTS = [1, 2, 5, 10];

export function MovementSheet({
  item,
  initialType,
  onClose,
  onSubmit,
}: MovementSheetProps) {
  const isLiquid = item.stock_kind === 'liquid';
  const [type, setType] = useState<MovementType>(initialType);
  const [adjustDirection, setAdjustDirection] = useState<'add' | 'remove'>('add');
  const [amountInput, setAmountInput] = useState<string>(isLiquid ? '0.5' : '1');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const parsedAmount = Number(amountInput.replace(',', '.'));
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const delta =
    type === 'in'
      ? validAmount
      : type === 'out'
        ? -validAmount
        : adjustDirection === 'add'
          ? validAmount
          : -validAmount;

  const projectedStock = Math.round((item.current_stock + delta) * 100) / 100;
  const wouldGoNegative = projectedStock < 0;

  const liquidFillPct = (() => {
    if (validAmount <= 0) return 0;
    const mod = validAmount % 1;
    if (mod === 0) return 100;
    return 50;
  })();

  function setNumericAmount(next: number) {
    const clamped = Math.max(0, Math.round(next * 10) / 10);
    setAmountInput(clamped === 0 ? '' : String(clamped));
    setError(null);
  }

  function stepAmount(step: number) {
    const base = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    setNumericAmount(base + step);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (validAmount <= 0) {
      setError('Lütfen sıfırdan büyük bir miktar seçin.');
      return;
    }
    if (wouldGoNegative) {
      setError('Stok sıfırın altına düşemez.');
      return;
    }

    setIsSaving(true);
    setError(null);
    const res = await onSubmit({
      itemId: item.id,
      type,
      amount: validAmount,
      adjustDirection: type === 'adjust' ? adjustDirection : undefined,
      note,
    });
    setIsSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'İşlem kaydedilemedi.');
      return;
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movement-sheet-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border dark:border-stone-800 dark:bg-stone-900 sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300 dark:bg-stone-700 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              {isLiquid ? 'Sıvı Malzeme' : 'Adet / Paketli Malzeme'} · {item.unit}
            </p>
            <h2
              id="movement-sheet-title"
              className="truncate text-lg font-bold text-stone-900 dark:text-stone-50"
            >
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-lg font-bold text-stone-700 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            ✕
          </button>
        </div>

        {/* Action type selector */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => setType('in')}
            className={`min-h-11 rounded-xl text-sm font-bold transition-colors ${
              type === 'in'
                ? 'bg-teal-800 text-white shadow-xs dark:bg-teal-700'
                : 'text-stone-700 active:bg-stone-200 dark:text-stone-300 dark:active:bg-stone-700'
            }`}
          >
            + Giriş
          </button>
          <button
            type="button"
            onClick={() => setType('out')}
            className={`min-h-11 rounded-xl text-sm font-bold transition-colors ${
              type === 'out'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-stone-700 active:bg-stone-200 dark:text-stone-300 dark:active:bg-stone-700'
            }`}
          >
            − Kullanım
          </button>
          <button
            type="button"
            onClick={() => setType('adjust')}
            className={`min-h-11 rounded-xl text-sm font-bold transition-colors ${
              type === 'adjust'
                ? 'bg-stone-800 text-white shadow-xs dark:bg-stone-600'
                : 'text-stone-700 active:bg-stone-200 dark:text-stone-300 dark:active:bg-stone-700'
            }`}
          >
            Düzeltme
          </button>
        </div>

        {type === 'adjust' ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAdjustDirection('add')}
              className={`min-h-11 rounded-xl border text-sm font-semibold ${
                adjustDirection === 'add'
                  ? 'border-teal-700 bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              Stok Artır (+)
            </button>
            <button
              type="button"
              onClick={() => setAdjustDirection('remove')}
              className={`min-h-11 rounded-xl border text-sm font-semibold ${
                adjustDirection === 'remove'
                  ? 'border-red-700 bg-red-50 text-red-900 dark:bg-red-950/60 dark:text-red-200'
                  : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              Stok Azalt (−)
            </button>
          </div>
        ) : null}

        <form onSubmit={handleSave} className="mt-4 flex flex-col gap-4">
          {isLiquid ? (
            <div className="flex flex-col gap-3">
              {/* Compact Bidon Status + Quick Presets */}
              <div className="flex items-center gap-3 rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-900 dark:bg-cyan-950/35">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="h-1.5 w-4 rounded-t-sm border-2 border-b-0 border-cyan-800 bg-cyan-100 dark:border-cyan-400 dark:bg-cyan-950" />
                  <div className="relative h-14 w-10 overflow-hidden rounded-lg border-2 border-cyan-800 bg-white dark:border-cyan-400 dark:bg-stone-900">
                    <div
                      className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-cyan-600 to-teal-400 transition-all duration-200"
                      style={{ height: `${liquidFillPct}%` }}
                    />
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-cyan-900/40 dark:border-cyan-200/40" />
                  </div>
                </div>

                <div className="grid flex-1 grid-cols-4 gap-2">
                  {LIQUID_PRESETS.map((preset) => {
                    const isSelected = validAmount === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setNumericAmount(preset.value)}
                        className={`flex min-h-12 flex-col items-center justify-center rounded-xl border px-1 py-1 transition-colors ${
                          isSelected
                            ? 'border-cyan-800 bg-cyan-800 text-white shadow-xs dark:border-cyan-500 dark:bg-cyan-600'
                            : 'border-cyan-200 bg-white text-stone-900 active:bg-cyan-100 dark:border-cyan-900 dark:bg-stone-900 dark:text-stone-100 dark:active:bg-cyan-950'
                        }`}
                      >
                        <span className="text-base font-black leading-none">
                          {formatQty(preset.value)}
                        </span>
                        <span
                          className={`mt-1 text-[10px] font-bold leading-none ${
                            isSelected
                              ? 'text-cyan-100'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {preset.label === 'Yarım' ? 'Yarım' : item.unit}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {STANDARD_AMOUNTS.map((val) => {
                const isSelected = validAmount === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNumericAmount(val)}
                    className={`min-h-12 rounded-xl border text-base font-extrabold transition-colors ${
                      isSelected
                        ? 'border-teal-800 bg-teal-800 text-white dark:border-teal-600 dark:bg-teal-700'
                        : 'border-stone-200 bg-stone-50 text-stone-900 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          )}

          {/* Numeric Stepper + Direct Input */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepAmount(isLiquid ? -0.5 : -1)}
              aria-label="Azalt"
              className="flex h-13 w-16 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-stone-100 text-base font-extrabold text-stone-900 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
            >
              {isLiquid ? '−0,5' : '−'}
            </button>
            <div className="relative flex-1">
              <input
                type="text"
                inputMode={isLiquid ? 'decimal' : 'numeric'}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                placeholder="0"
                aria-label="Miktar"
                className="h-13 w-full rounded-xl border border-stone-300 bg-white px-4 pr-16 text-center text-xl font-black text-stone-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-50"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold uppercase text-stone-500 dark:text-stone-400">
                {item.unit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => stepAmount(isLiquid ? 0.5 : 1)}
              aria-label="Artır"
              className="flex h-13 w-16 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-stone-100 text-base font-extrabold text-stone-900 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
            >
              {isLiquid ? '+0,5' : '+'}
            </button>
          </div>

          {/* Live Stock Preview */}
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
              wouldGoNegative
                ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200'
                : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-800 dark:bg-stone-800/70 dark:text-stone-300'
            }`}
          >
            <span>
              Mevcut: <strong>{formatQty(item.current_stock)} {item.unit}</strong>
            </span>
            <span>
              Sonrası:{' '}
              <strong
                className={
                  wouldGoNegative
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-stone-950 dark:text-stone-50'
                }
              >
                {formatQty(projectedStock)} {item.unit}
              </strong>
            </span>
          </div>

          {/* Optional Note */}
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Not (isteğe bağlı, örn: 2. kat)"
            className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500"
          />

          {error ? (
            <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSaving || validAmount <= 0 || wouldGoNegative}
            className={`min-h-13 w-full rounded-xl px-5 text-base font-bold text-white shadow-sm transition-colors disabled:opacity-50 ${
              type === 'in'
                ? 'bg-teal-800 active:bg-teal-900 dark:bg-teal-700'
                : type === 'out'
                  ? 'bg-amber-600 active:bg-amber-700'
                  : 'bg-stone-900 active:bg-stone-800 dark:bg-stone-700'
            }`}
          >
            {isSaving
              ? 'Kaydediliyor...'
              : type === 'in'
                ? 'Girişi Kaydet'
                : type === 'out'
                  ? 'Kullanımı Kaydet'
                  : 'Düzeltmeyi Kaydet'}
          </button>
        </form>
      </div>
    </div>
  );
}
