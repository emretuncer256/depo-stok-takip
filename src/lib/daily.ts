import type { RecentMovementView } from '@/lib/data';

export interface DailyItemTotal {
  item_id: string;
  item_name: string;
  unit: string;
  incoming: number;
  outgoing: number;
  adjustment: number;
}

export interface DailyBatch {
  id: string;
  created_at: string;
  created_by_name: string;
  type: RecentMovementView['type'];
  note: string | null;
  movements: RecentMovementView[];
}

export interface DailyMovementGroup {
  date: string;
  batches: DailyBatch[];
  items: DailyItemTotal[];
  totalsByUnit: { unit: string; incoming: number; outgoing: number }[];
}

export function getIstanbulDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function groupMovementsByDay(
  movements: RecentMovementView[]
): DailyMovementGroup[] {
  const days = new Map<
    string,
    { movements: RecentMovementView[]; batches: Map<string, RecentMovementView[]> }
  >();

  for (const movement of movements) {
    const dayKey = getIstanbulDateKey(movement.created_at);
    let day = days.get(dayKey);
    if (!day) {
      day = { movements: [], batches: new Map() };
      days.set(dayKey, day);
    }
    day.movements.push(movement);
    const batchKey = movement.batch_id || movement.id;
    const batch = day.batches.get(batchKey) ?? [];
    batch.push(movement);
    day.batches.set(batchKey, batch);
  }

  return [...days.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, day]) => {
      const items = new Map<string, DailyItemTotal>();
      const unitTotals = new Map<string, { unit: string; incoming: number; outgoing: number }>();
      for (const movement of day.movements) {
        const total = items.get(movement.item_id) ?? {
          item_id: movement.item_id,
          item_name: movement.item_name,
          unit: movement.item_unit,
          incoming: 0,
          outgoing: 0,
          adjustment: 0,
        };
        if (movement.type === 'in') total.incoming += movement.qty;
        else if (movement.type === 'out') total.outgoing += Math.abs(movement.qty);
        else total.adjustment += movement.qty;
        items.set(movement.item_id, total);

        const unitTotal = unitTotals.get(movement.item_unit) ?? {
          unit: movement.item_unit,
          incoming: 0,
          outgoing: 0,
        };
        if (movement.type === 'in') unitTotal.incoming += movement.qty;
        if (movement.type === 'out') unitTotal.outgoing += Math.abs(movement.qty);
        unitTotals.set(movement.item_unit, unitTotal);
      }

      const batches = [...day.batches.entries()]
        .map(([id, entries]) => ({
          id,
          created_at: entries[0].created_at,
          created_by_name: entries[0].created_by_name,
          type: entries[0].type,
          note: entries[0].note,
          movements: entries,
        }))
        .sort((left, right) => right.created_at.localeCompare(left.created_at));

      return {
        date,
        batches,
        items: [...items.values()].sort((left, right) =>
          left.item_name.localeCompare(right.item_name, 'tr')
        ),
        totalsByUnit: [...unitTotals.values()].sort((left, right) =>
          left.unit.localeCompare(right.unit, 'tr')
        ),
      };
    });
}
