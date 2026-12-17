import { fetchCriticalItemCount } from '@/lib/data';
import type { ItemWithStock } from '@/lib/types';

export async function CriticalCountBadge({
  items,
}: {
  items?: Promise<ItemWithStock[]>;
} = {}) {
  const count = items
    ? (await items).filter((item) => item.is_active && item.status === 'red').length
    : await fetchCriticalItemCount();

  if (count === 0) return null;

  return (
    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">
      {count}
    </span>
  );
}
