import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { requireAuthenticatedUser } from '@/lib/auth';

const sections = [
  {
    href: '/malzemeler',
    title: 'Malzeme Yönetimi',
    description: 'Malzemeleri, eşikleri ve tedarik durumlarını düzenleyin.',
    icon: '□',
  },
  {
    href: '/hareketler',
    title: 'Hareket Geçmişi',
    description: 'Tek tek stok hareketlerini inceleyin veya geri alın.',
    icon: '◷',
  },
  {
    href: '/bildirimler',
    title: 'Bildirim Ayarları',
    description: 'Uyarı saatlerini ve bu cihazdaki bildirimleri yönetin.',
    icon: '◉',
  },
];

export default async function OtherPage() {
  const { profile } = await requireAuthenticatedUser();
  return (
    <AppShell profile={profile} subtitle="Diğer Araçlar">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 pt-4">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="flex min-h-20 items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-stone-800 dark:bg-stone-900 dark:focus-visible:outline-teal-300"
          >
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xl font-black text-teal-900 dark:bg-teal-950/70 dark:text-teal-200"
            >
              {section.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-stone-900 dark:text-stone-100">
                {section.title}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {section.description}
              </span>
            </span>
            <span aria-hidden="true" className="ml-auto text-stone-400">›</span>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
