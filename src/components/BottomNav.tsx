'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface BottomNavProps {
  criticalCount?: ReactNode;
}

export function BottomNav({ criticalCount = null }: BottomNavProps) {
  const pathname = usePathname();

  const items = [
    {
      href: '/depo',
      label: 'Depo',
      badge: null,
      icon: (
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
      ),
    },
    {
      href: '/yonetim',
      label: 'Özet',
      badge: criticalCount,
      icon: (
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
            d="M4 19h16M7 15V9m5 6V5m5 10v-4"
          />
        </svg>
      ),
    },
    {
      href: '/gunluk',
      label: 'Günlük',
      badge: null,
      icon: (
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
            d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 012 2v13a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z"
          />
        </svg>
      ),
    },
    {
      href: '/diger',
      label: 'Diğer',
      badge: null,
      icon: (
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
            d="M5 12h.01M12 12h.01M19 12h.01"
          />
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      ),
    },
  ];

  return (
    <nav
      aria-label="Ana menü"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/95"
    >
      <div className="mx-auto grid w-full max-w-lg grid-cols-4 gap-1 px-2 py-1.5">
        {items.map((item) => {
          const isMoreRoute =
            item.href === '/diger' &&
            ['/diger', '/bildirimler', '/malzemeler', '/urunler', '/hareketler'].includes(pathname);
          const isActive = pathname === item.href || isMoreRoute;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-bold transition-colors ${
                isActive
                  ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/80 dark:text-teal-200'
                  : 'text-stone-600 active:bg-stone-100 dark:text-stone-400 dark:active:bg-stone-800'
              }`}
            >
              <span className="relative">
                {item.icon}
                {item.badge}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
