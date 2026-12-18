'use client';

import { groupMovementsByDay } from '@/lib/daily';
import { formatQty } from '@/lib/stock';
import type { RecentMovementView } from '@/lib/data';

export function DailyWorkspace({
  movements,
}: {
  movements: RecentMovementView[];
}) {
  const days = groupMovementsByDay(movements);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pt-4">
      {days.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Henüz günlük hareket kaydı yok.
        </div>
      ) : (
        days.map((day) => (
          <section
            key={day.date}
            className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="border-b border-stone-200 bg-stone-50 px-4 py-3 dark:border-stone-800 dark:bg-stone-950/50">
              <h2 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
                {new Date(`${day.date}T12:00:00+03:00`).toLocaleDateString(
                  'tr-TR',
                  { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
                )}
              </h2>
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                {day.items.length} malzeme · {day.batches.length} kayıt grubu
              </p>
            </div>

            <div className="divide-y divide-stone-100 px-4 dark:divide-stone-800">
              {day.items.map((item) => (
                <div
                  key={item.item_id}
                  className="flex flex-col gap-2 py-3"
                >
                  <div className="min-w-0 flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                      {item.item_name}
                    </p>
                    <span className="shrink-0 text-[11px] text-stone-500 dark:text-stone-400">{item.unit}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.incoming > 0 ? (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                        +{formatQty(item.incoming)} giriş
                      </span>
                    ) : null}
                    {item.outgoing > 0 ? (
                      <span className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                        −{formatQty(item.outgoing)} kullanım
                      </span>
                    ) : null}
                    {item.adjustment !== 0 ? (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        {item.adjustment > 0 ? '+' : '−'}{formatQty(Math.abs(item.adjustment))} düzeltme
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <details className="border-t border-stone-200 dark:border-stone-800">
              <summary className="min-h-12 cursor-pointer px-4 py-3 text-xs font-bold text-teal-900 marker:text-teal-700 dark:text-teal-200 dark:marker:text-teal-300">
                İşlem saatleri ve kayıtları
              </summary>
              <div className="space-y-2 px-4 pb-4">
                {day.batches.map((batch) => (
                  <article
                    key={batch.id}
                    className="rounded-xl border border-stone-200 p-3 dark:border-stone-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {batch.type === 'in'
                          ? 'Giriş'
                          : batch.type === 'out'
                            ? 'Kullanım'
                            : 'Düzeltme'}{' '}
                        · {batch.created_by_name}
                      </p>
                      <time className="shrink-0 text-[11px] text-stone-500 dark:text-stone-400">
                        {new Date(batch.created_at).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Europe/Istanbul',
                        })}
                      </time>
                    </div>
                    {batch.note ? (
                      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                        {batch.note}
                      </p>
                    ) : null}
                    <ul className="mt-2 space-y-1">
                      {batch.movements.map((movement) => (
                        <li
                          key={movement.id}
                          className="flex justify-between gap-2 text-xs text-stone-700 dark:text-stone-300"
                        >
                          <span className="truncate">{movement.item_name}</span>
                          <span className="shrink-0 font-bold">
                            {movement.type === 'out' ? '−' : movement.qty > 0 ? '+' : '−'}
                            {formatQty(Math.abs(movement.qty))} {movement.item_unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </details>
          </section>
        ))
      )}
    </div>
  );
}
