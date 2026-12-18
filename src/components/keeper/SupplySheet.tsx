'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { completeSupplyAction, orderSupplyAction } from '@/app/actions/keeper';
import { formatQty } from '@/lib/stock';
import type { ItemWithStock } from '@/lib/types';

export function SupplySheet({ item, onClose, onSaved }: {
  item: ItemWithStock;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const ordered = item.incoming_status === 'ordered';
  const router = useRouter();
  const [quantity, setQuantity] = useState(
    ordered && item.incoming_qty !== null ? String(item.incoming_qty).replace('.', ',') : ''
  );
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const qty = quantity.trim() === '' ? null : Number(quantity.replace(',', '.'));
    if (qty !== null && (!Number.isFinite(qty) || qty <= 0)) {
      setError('Pozitif bir miktar girin veya boş bırakın.');
      return;
    }
    setSaving(true);
    setError(null);
    const result = ordered
      ? await completeSupplyAction(item.id, qty)
      : await orderSupplyAction({ itemId: item.id, quantity: qty, expectedDate: date || null, note });
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? 'İşlem kaydedilemedi.');
      return;
    }
    router.refresh();
    onSaved(ordered ? (qty === null ? 'Tedarik tamamlandı.' : formatQty(qty) + ' ' + item.unit + ' stoğa eklendi.') : 'Sipariş kaydedildi.');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="supply-title">
      <form onSubmit={submit} className="w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] dark:bg-stone-900 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="supply-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">{ordered ? 'Tedarik geldi' : 'Sipariş verildi'}</h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">{item.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat" className="h-11 w-11 rounded-xl border border-stone-300 text-xl dark:border-stone-700">×</button>
        </div>
        {ordered ? (
          <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-950 dark:bg-teal-950/50 dark:text-teal-100">
            Beklenen miktar varsa alana gelir. Gelen miktarı kontrol edin. Alanı boş bırakırsanız stok değişmeden sipariş tamamlanır.
          </p>
        ) : (
          <p className="text-sm text-stone-600 dark:text-stone-400">Siparişi işaretlemek stok miktarını değiştirmez. Tedarik beklerken stok uyarıları durur.</p>
        )}
        <label className="block space-y-1 text-sm font-semibold">
          <span>{ordered ? 'Gelen miktar' : 'Beklenen miktar'} ({item.unit}, isteğe bağlı)</span>
          <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" placeholder={ordered && item.incoming_qty !== null ? 'Beklenen: ' + formatQty(item.incoming_qty) : 'Boş bırakılabilir'} className="min-h-12 w-full rounded-xl border border-stone-300 bg-transparent px-3 dark:border-stone-700" />
        </label>
        {!ordered ? (
          <>
            <label className="block space-y-1 text-sm font-semibold">
              <span>Beklenen tarih (isteğe bağlı)</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-12 w-full rounded-xl border border-stone-300 bg-transparent px-3 dark:border-stone-700" />
            </label>
            <label className="block space-y-1 text-sm font-semibold">
              <span>Not (isteğe bağlı)</span>
              <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} className="min-h-12 w-full rounded-xl border border-stone-300 bg-transparent px-3 dark:border-stone-700" />
            </label>
          </>
        ) : null}
        {error ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
        <button disabled={saving} type="submit" className="min-h-12 w-full rounded-xl bg-teal-800 font-bold text-white disabled:opacity-50 dark:bg-teal-700">
          {saving ? 'Kaydediliyor…' : ordered ? 'Geldi, tamamla' : 'Siparişi kaydet'}
        </button>
      </form>
    </div>
  );
}
