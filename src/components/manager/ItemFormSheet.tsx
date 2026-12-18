'use client';

import { useState } from 'react';
import type { SaveItemInput } from '@/app/actions/manager';
import type { IncomingStatus, ItemUnit, ItemWithStock, StockKind } from '@/lib/types';

interface ItemFormSheetProps {
  item: ItemWithStock | null;
  onClose: () => void;
  onSave: (input: SaveItemInput) => Promise<{ ok: boolean; error?: string }>;
  onDelete?: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
}

const UNITS: { value: ItemUnit; label: string }[] = [
  { value: 'bidon', label: 'Bidon' },
  { value: 'koli', label: 'Koli' },
  { value: 'paket', label: 'Paket' },
  { value: 'adet', label: 'Adet' },
];

export function ItemFormSheet({
  item,
  onClose,
  onSave,
  onDelete,
}: ItemFormSheetProps) {
  const [name, setName] = useState(item?.name ?? '');
  const [stockKind, setStockKind] = useState<StockKind>(
    item?.stock_kind ?? 'standard'
  );
  const [unit, setUnit] = useState<ItemUnit>(item?.unit ?? 'adet');
  const [yellowInput, setYellowInput] = useState(
    String(item?.yellow_threshold ?? 6)
  );
  const [redInput, setRedInput] = useState(String(item?.red_threshold ?? 2));
  const [isActive, setIsActive] = useState(item?.is_active ?? true);
  const [incomingStatus, setIncomingStatus] = useState<IncomingStatus>(
    item?.incoming_status ?? 'none'
  );
  const [incomingQty, setIncomingQty] = useState(
    item?.incoming_qty === null || item?.incoming_qty === undefined
      ? ''
      : String(item.incoming_qty)
  );
  const [incomingDate, setIncomingDate] = useState(
    item?.incoming_expected_date ?? ''
  );
  const [incomingNote, setIncomingNote] = useState(item?.incoming_note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleKindChange(nextKind: StockKind) {
    setStockKind(nextKind);
    if (!item) {
      if (nextKind === 'liquid' && unit !== 'bidon' && unit !== 'adet') {
        setUnit('bidon');
      } else if (nextKind === 'standard' && unit === 'bidon') {
        setUnit('koli');
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const yellow = Number(yellowInput.replace(',', '.'));
    const red = Number(redInput.replace(',', '.'));

    if (!name.trim()) {
      setError('Ürün adı girin.');
      return;
    }
    if (!Number.isFinite(yellow) || !Number.isFinite(red) || yellow < 0 || red < 0) {
      setError('Geçerli eşik değerleri girin.');
      return;
    }
    if (red > yellow) {
      setError('Kritik eşik, azalıyor eşiğinden büyük olamaz.');
      return;
    }

    const parsedIncomingQty = incomingQty.trim()
      ? Number(incomingQty.replace(',', '.'))
      : null;
    if (
      incomingStatus !== 'none' &&
      parsedIncomingQty !== null &&
      (!Number.isFinite(parsedIncomingQty) || parsedIncomingQty <= 0)
    ) {
      setError('Beklenen tedarik miktarı sıfırdan büyük olmalı.');
      return;
    }

    setIsSaving(true);
    const res = await onSave({
      id: item?.id,
      name: name.trim(),
      stock_kind: stockKind,
      unit,
      yellow_threshold: yellow,
      red_threshold: red,
      is_active: isActive,
      incoming_status: incomingStatus,
      incoming_qty: parsedIncomingQty,
      incoming_expected_date: incomingDate || null,
      incoming_note: incomingNote,
    });
    setIsSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Kaydedilemedi.');
      return;
    }
    onClose();
  }

  async function handleDelete() {
    if (!item || !onDelete) return;
    setIsSaving(true);
    setError(null);
    const res = await onDelete(item.id);
    setIsSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Ürün silinemedi.');
      return;
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border dark:border-stone-800 dark:bg-stone-900 sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300 dark:bg-stone-700 sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <h2
            id="item-form-title"
            className="text-lg font-bold text-stone-900 dark:text-stone-50"
          >
            {item ? 'Ürünü Düzenle' : 'Yeni Ürün Ekle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-lg font-bold text-stone-700 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="item-name"
              className="text-sm font-semibold text-stone-800 dark:text-stone-200"
            >
              Ürün Adı
            </label>
            <input
              id="item-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Sıvı El Sabunu (5L)"
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 focus:border-teal-700 focus:outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              Stok Cinsi
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleKindChange('liquid')}
                className={`min-h-12 rounded-xl border px-3 text-sm font-bold ${
                  stockKind === 'liquid'
                    ? 'border-cyan-800 bg-cyan-50 text-cyan-950 dark:border-cyan-500 dark:bg-cyan-950/60 dark:text-cyan-100'
                    : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
                }`}
              >
                Sıvı (Yarım Bidon)
              </button>
              <button
                type="button"
                onClick={() => handleKindChange('standard')}
                className={`min-h-12 rounded-xl border px-3 text-sm font-bold ${
                  stockKind === 'standard'
                    ? 'border-teal-800 bg-teal-50 text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                    : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
                }`}
              >
                Adet / Koli / Paket
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              Birim
            </span>
            <div className="grid grid-cols-4 gap-2">
              {UNITS.map((u) => (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => setUnit(u.value)}
                  className={`min-h-11 rounded-xl border text-sm font-bold ${
                    unit === u.value
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                      : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="yellow-threshold"
                className="text-xs font-bold text-amber-900 dark:text-amber-300"
              >
                Azalıyor Eşiği (Sarı)
              </label>
              <input
                id="yellow-threshold"
                type="text"
                inputMode="decimal"
                required
                value={yellowInput}
                onChange={(e) => setYellowInput(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 text-base font-bold text-stone-900 focus:border-amber-600 focus:outline-none dark:border-amber-800 dark:bg-amber-950/30 dark:text-stone-100"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="red-threshold"
                className="text-xs font-bold text-red-900 dark:text-red-300"
              >
                Kritik Eşiği (Kırmızı)
              </label>
              <input
                id="red-threshold"
                type="text"
                inputMode="decimal"
                required
                value={redInput}
                onChange={(e) => setRedInput(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-red-300 bg-red-50/40 px-3 text-base font-bold text-stone-900 focus:border-red-600 focus:outline-none dark:border-red-800 dark:bg-red-950/30 dark:text-stone-100"
              />
            </div>
          </div>

          {item ? (
            <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 dark:border-stone-700 dark:bg-stone-800/70">
              <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                Ürün Aktif (Depo listesinde görünsün)
              </span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-5 w-5 accent-teal-800"
              />
            </label>
          ) : null}

          {item ? (
            <fieldset className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-3 dark:border-stone-700">
              <legend className="px-1 text-sm font-bold text-stone-800 dark:text-stone-200">
                Tedarik durumu
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {([
                  ['none', 'Yok'],
                  ['ordered', 'Sipariş verildi'],
                  ['procured', 'Temin edildi'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={incomingStatus === value}
                    onClick={() => setIncomingStatus(value)}
                    className={`min-h-11 rounded-xl border px-2 text-xs font-bold ${
                      incomingStatus === value
                        ? 'border-teal-800 bg-teal-50 text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                        : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {incomingStatus !== 'none' ? (
                <>
                  <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    Bu ürün tedarik beklerken sarı/kırmızı uyarı listelerinden ve bildirimlerden çıkar. Giriş kaydı beklenen miktarı azaltır.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Beklenen miktar (isteğe bağlı)
                      <input
                        type="text"
                        inputMode="decimal"
                        value={incomingQty}
                        onChange={(event) => setIncomingQty(event.target.value)}
                        placeholder="Bilinmiyorsa boş bırakın"
                        className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Beklenen tarih
                      <input
                        type="date"
                        value={incomingDate}
                        onChange={(event) => setIncomingDate(event.target.value)}
                        className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                      />
                    </label>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Tedarik notu
                    <input
                      type="text"
                      maxLength={120}
                      value={incomingNote}
                      onChange={(event) => setIncomingNote(event.target.value)}
                      placeholder="İsteğe bağlı"
                      className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    />
                  </label>
                </>
              ) : null}
            </fieldset>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSaving}
            className="min-h-13 w-full rounded-xl bg-teal-800 px-5 text-base font-bold text-white shadow-xs active:bg-teal-900 disabled:opacity-50 dark:bg-teal-700"
          >
            {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>

          {item && onDelete ? (
            confirmDelete ? (
              <div className="rounded-2xl border border-red-300 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/50">
                <p className="text-xs font-semibold text-red-900 dark:text-red-200">
                  Bu ürün ve tüm geçmiş stok hareketleri kalıcı olarak silinecek.
                  Emin misiniz?
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-11 rounded-xl border border-stone-300 bg-white text-xs font-bold text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleDelete}
                    className="min-h-11 rounded-xl bg-red-700 text-xs font-bold text-white active:bg-red-800"
                  >
                    Evet, Kalıcı Sil
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmDelete(true)}
                className="min-h-12 w-full rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-bold text-red-800 active:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                Ürünü Sil
              </button>
            )
          ) : null}
        </form>
      </div>
    </div>
  );
}
