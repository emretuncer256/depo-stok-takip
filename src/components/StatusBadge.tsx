import type { StockStatus } from '@/lib/types';

const STATUS_STYLES: Record<
  StockStatus,
  { label: string; badgeClass: string; dotClass: string; icon: string }
> = {
  red: {
    label: 'Kritik',
    badgeClass:
      'border-red-200 bg-red-100 text-red-900 dark:border-red-900/70 dark:bg-red-950/70 dark:text-red-200',
    dotClass: 'bg-red-600 dark:bg-red-500',
    icon: '!',
  },
  yellow: {
    label: 'Azalıyor',
    badgeClass:
      'border-amber-200 bg-amber-100 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/70 dark:text-amber-200',
    dotClass: 'bg-amber-500',
    icon: '▲',
  },
  green: {
    label: 'Yeterli',
    badgeClass:
      'border-emerald-200 bg-emerald-100 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/70 dark:text-emerald-200',
    dotClass: 'bg-emerald-600 dark:bg-emerald-500',
    icon: '✓',
  },
};

export function StatusBadge({ status }: { status: StockStatus }) {
  const cfg = STATUS_STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${cfg.badgeClass}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white ${cfg.dotClass}`}
      >
        {cfg.icon}
      </span>
      {cfg.label}
    </span>
  );
}
