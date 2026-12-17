import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/actions/auth';
import { getCurrentSession, getHomePathForRole } from '@/lib/auth';

async function RoleRouter() {
  const session = await getCurrentSession();

  if (!session) {
    redirect('/login');
  }

  if (session.profile) {
    redirect(getHomePathForRole(session.profile.role));
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <div className="rounded-3xl border border-amber-300 bg-white p-6 shadow-sm dark:border-amber-900 dark:bg-stone-900">
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-50">
          Rol Ataması Bekleniyor
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          <strong>{session.email ?? 'Hesabınız'}</strong> ile oturum açıldı ancak
          henüz{' '}
          <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">
            profiles
          </code>{' '}
          tablosunda rol tanımı yok. Yöneticinizden depo sorumlusu veya yönetici
          yetkisi tanımlamasını isteyin.
        </p>

        <form action={signOutAction} className="mt-6">
          <button
            type="submit"
            className="min-h-12 w-full rounded-xl bg-stone-900 px-4 text-sm font-bold text-white active:bg-stone-800 dark:bg-stone-100 dark:text-stone-900"
          >
            Çıkış Yap
          </button>
        </form>
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center px-5">
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Yükleniyor...
          </p>
        </main>
      }
    >
      <RoleRouter />
    </Suspense>
  );
}
