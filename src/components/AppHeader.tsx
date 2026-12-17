import { signOutAction } from '@/app/actions/auth';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { UserRole } from '@/lib/types';

interface AppHeaderProps {
  userName: string;
  role: UserRole;
  subtitle?: string;
}

export function AppHeader({ userName, role, subtitle }: AppHeaderProps) {
  const roleLabel = role === 'manager' ? 'Yönetici' : 'Depo Sorumlusu';

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/95">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-2.5 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-800 text-white shadow-xs dark:bg-teal-700">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-base font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
                Yurt Depo
              </h1>
              <span
                className={
                  role === 'manager'
                    ? 'inline-flex shrink-0 items-center rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-950 dark:bg-amber-950/80 dark:text-amber-200'
                    : 'inline-flex shrink-0 items-center rounded-md bg-teal-100 px-1.5 py-0.5 text-[11px] font-bold text-teal-950 dark:bg-teal-950/80 dark:text-teal-200'
                }
              >
                {roleLabel}
              </span>
            </div>
            <p className="truncate text-xs text-stone-600 dark:text-stone-400">
              {subtitle ? `${userName} · ${subtitle}` : userName}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <form action={signOutAction}>
            <button
              type="submit"
              className="min-h-11 rounded-xl border border-stone-300 bg-stone-50 px-3 text-xs font-bold text-stone-800 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:active:bg-stone-700"
            >
              Çıkış
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
