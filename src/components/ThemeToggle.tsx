'use client';

import { useState, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'yurt-depo-theme';
const emptySubscribe = () => () => {};

function getIsDarkFromDom(): boolean {
  return document.documentElement.classList.contains('dark');
}

export function ThemeToggle() {
  const domIsDark = useSyncExternalStore(
    emptySubscribe,
    getIsDarkFromDom,
    () => false
  );
  const [overrideDark, setOverrideDark] = useState<boolean | null>(null);
  const isDark = overrideDark ?? domIsDark;

  function toggleTheme() {
    const next = !isDark;
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
    setOverrideDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
      title={isDark ? 'Açık Tema' : 'Koyu Tema'}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 transition-colors active:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-amber-300 dark:active:bg-stone-700"
    >
      {isDark ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-5 w-5"
        >
          <circle cx="12" cy="12" r="4" />
          <path
            strokeLinecap="round"
            d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"
          />
        </svg>
      ) : (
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
            d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"
          />
        </svg>
      )}
    </button>
  );
}
