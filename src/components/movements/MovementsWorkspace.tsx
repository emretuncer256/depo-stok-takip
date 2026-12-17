'use client';

import { useState } from 'react';
import { undoMovementAction } from '@/app/actions/keeper';
import { formatQty } from '@/lib/stock';
import type { RecentMovementView } from '@/lib/data';
import type { MovementType } from '@/lib/types';

interface MovementsWorkspaceProps {
  movements: RecentMovementView[];
}

export function MovementsWorkspace({ movements }: MovementsWorkspaceProps) {
  const [filterType, setFilterType] = useState<'all' | MovementType>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  const filtered =
    filterType === 'all'
      ? movements
      : movements.filter((m) => m.type === filterType);

  function showToast(kind: 'ok' | 'err', text: string) {
    setToast({ kind, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }

  async function handleDelete(movementId: string) {
    setDeletingId(movementId);
    const res = await undoMovementAction(movementId);
    setDeletingId(null);

    if (!res.ok) {
      showToast('err', res.error ?? 'Hareket silinemedi.');
      return;
    }

    showToast('ok', 'Hareket silindi ve stok güncellendi.');
  }

  const filterChips: { id: 'all' | MovementType; label: string }[] = [
    { id: 'all', label: `Tümü (${movements.length})` },
    { id: 'in', label: 'Giriş' },
    { id: 'out', label: 'Kullanım' },
    { id: 'adjust', label: 'Düzeltme' },
  ];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pt-4">
      {toast ? (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/70 dark:text-red-200'
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {filterChips.map((chip) => {
          const active = filterType === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilterType(chip.id)}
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

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Gösterilecek stok hareketi bulunamadı.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((m) => {
            const isPositive = m.qty > 0;
            const typeLabel =
              m.type === 'in'
                ? 'Giriş'
                : m.type === 'out'
                  ? 'Kullanım'
                  : 'Düzeltme';
            const typeBadgeClass =
              m.type === 'in'
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                : m.type === 'out'
                  ? 'bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-200'
                  : 'bg-amber-100 text-amber-950 dark:bg-amber-950/70 dark:text-amber-200';

            const timeText = new Date(m.created_at).toLocaleString('tr-TR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        isPositive
                          ? 'bg-teal-100 text-teal-900 dark:bg-teal-950/70 dark:text-teal-200'
                          : 'bg-amber-100 text-amber-950 dark:bg-amber-950/70 dark:text-amber-200'
                      }`}
                    >
                      {isPositive ? `+${formatQty(m.qty)}` : formatQty(m.qty)}{' '}
                      {m.item_unit}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${typeBadgeClass}`}
                    >
                      {typeLabel}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    {m.item_name}
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-stone-700 dark:text-stone-300">
                    İşlemi yapan: {m.created_by_name}
                  </p>
                  <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                    {timeText}{m.note ? ` · "${m.note}"` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={deletingId === m.id}
                  onClick={() => handleDelete(m.id)}
                  className="min-h-12 shrink-0 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-800 active:bg-red-100 disabled:opacity-50 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-200"
                >
                  {deletingId === m.id ? 'Siliniyor...' : 'Sil'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
