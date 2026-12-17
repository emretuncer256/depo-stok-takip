'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
} from '@/app/actions/push';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const emptySubscribe = () => () => {};

function getIsStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

function getIsIos(): boolean {
  return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
}

function getIsInsecureNetwork(): boolean {
  return !window.isSecureContext;
}

interface PwaInstallAndPushCardProps {
  showPushControls: boolean;
}

export function PwaInstallAndPushCard({
  showPushControls,
}: PwaInstallAndPushCardProps) {
  const isStandalone = useSyncExternalStore(
    emptySubscribe,
    getIsStandalone,
    () => false
  );
  const isIos = useSyncExternalStore(emptySubscribe, getIsIos, () => false);
  const isInsecureNetwork = useSyncExternalStore(
    emptySubscribe,
    getIsInsecureNetwork,
    () => false
  );
  const isIosSafari = isIos && !isStandalone;

  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [pushState, setPushState] = useState<
    'idle' | 'subscribed' | 'denied' | 'unsupported' | 'needs_ios_install'
  >('idle');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dismissIosGuide, setDismissIosGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    let cancelled = false;

    async function checkPush() {
      if (!showPushControls) return;

      if (isIos && !isStandalone) {
        if (!cancelled) setPushState('needs_ios_install');
        return;
      }

      if (
        !('Notification' in window) ||
        !('serviceWorker' in navigator) ||
        !('PushManager' in window)
      ) {
        if (!cancelled) setPushState('unsupported');
        return;
      }

      if (Notification.permission === 'denied') {
        if (!cancelled) setPushState('denied');
        return;
      }

      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (!cancelled) setPushState(existing ? 'subscribed' : 'idle');
      } catch {
        if (!cancelled) setPushState('idle');
      }
    }

    void checkPush();

    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, [isIos, isStandalone, showPushControls]);

  async function handleInstallApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }

  async function handleEnablePush() {
    setMessage(null);
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setMessage('VAPID genel anahtarı (.env.local) tanımlı değil.');
      return;
    }

    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushState(permission === 'denied' ? 'denied' : 'idle');
        setMessage('Bildirim izni verilmedi.');
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        }));

      const json = sub.toJSON();
      const p256dh = json.keys?.p256dh ?? '';
      const auth = json.keys?.auth ?? '';
      const res = await savePushSubscriptionAction({
        endpoint: sub.endpoint,
        p256dh,
        auth,
      });

      if (!res.ok) {
        setMessage(res.error ?? 'Abonelik kaydedilemedi.');
        return;
      }

      setPushState('subscribed');
      setMessage('Bildirimler bu cihaz için aktif edildi.');
    } catch {
      setMessage('Bildirim kurulumunda hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisablePush() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await removePushSubscriptionAction(existing.endpoint);
        await existing.unsubscribe();
      }
      setPushState('idle');
      setMessage('Bu cihazdaki bildirim aboneliği kapatıldı.');
    } catch {
      setMessage('Bildirim kapatılırken hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  const showIosCard = isIosSafari && !dismissIosGuide;
  const showInstallBtn = !isStandalone && installPrompt !== null;
  const showHttpNotice = isInsecureNetwork && !isStandalone && !isIos;

  if (!showIosCard && !showInstallBtn && !showPushControls && !showHttpNotice) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {showHttpNotice ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-bold">Yerel Ağ (HTTP) Modu</p>
          <p className="mt-1 leading-relaxed">
            Android Chrome güvenlik gereği yalnızca <strong>HTTPS</strong>{' '}
            üzerinden tam PWA kurulumuna ve bildirimlere izin verir; yerel
            Wi-Fi adresinde sadece kısayol eklenebilir. Vercel&apos;e (HTTPS)
            alındığında doğrudan uygulama olarak yüklenir.
          </p>
        </section>
      ) : null}
      {showIosCard ? (
        <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-900 dark:bg-teal-950/50">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-teal-950 dark:text-teal-100">
                iPhone / iPad: Ana Ekrana Ekle
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-teal-900 dark:text-teal-200">
                iOS&apos;ta uygulama gibi kullanım ve bildirimler için:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissIosGuide(true)}
              aria-label="Kılavuzu gizle"
              className="min-h-9 min-w-9 rounded-lg text-xs font-bold text-teal-800 active:bg-teal-100 dark:text-teal-200 dark:active:bg-teal-900"
            >
              ✕
            </button>
          </div>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-xs font-medium text-teal-950 dark:text-teal-100">
            <li>Safari alt çubuktaki Paylaş (↑) simgesine dokunun.</li>
            <li>&ldquo;Ana Ekrana Ekle&rdquo; seçeneğini seçin.</li>
            <li>Uygulamayı Ana Ekrandaki simgeden açın.</li>
          </ol>
        </section>
      ) : null}

      {showInstallBtn ? (
        <button
          type="button"
          onClick={handleInstallApp}
          className="min-h-12 w-full rounded-2xl border border-teal-700 bg-teal-50 px-4 text-sm font-bold text-teal-950 active:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-100"
        >
          Uygulamayı Telefona Yükle (Ana Ekrana Ekle)
        </button>
      ) : null}

      {showPushControls ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Stok Uyarı Bildirimleri
              </h2>
              <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                {pushState === 'subscribed'
                  ? 'Aktif (09:00 sarı/kırmızı, 13:00 ve 18:00 kırmızı özet)'
                  : pushState === 'needs_ios_install'
                    ? 'iOS bildirimleri için önce Ana Ekrana ekleyin.'
                    : pushState === 'denied'
                      ? 'Tarayıcı bildirim izni engellenmiş. Ayarlardan açın.'
                      : pushState === 'unsupported'
                        ? 'Bu tarayıcı anlık bildirimi desteklemiyor.'
                        : 'Düşük stok özetlerini bu cihaza almak için açın.'}
              </p>
            </div>

            {pushState === 'idle' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleEnablePush}
                className="min-h-12 shrink-0 rounded-xl bg-teal-800 px-4 text-xs font-bold text-white active:bg-teal-900 disabled:opacity-50 dark:bg-teal-700"
              >
                {busy ? 'Açılıyor...' : 'Bildirimleri Aç'}
              </button>
            ) : pushState === 'subscribed' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleDisablePush}
                className="min-h-12 shrink-0 rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-xs font-bold text-stone-800 active:bg-stone-200 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                {busy ? 'Kapatılıyor...' : 'Kapat'}
              </button>
            ) : null}
          </div>

          {message ? (
            <p className="mt-2 text-xs font-semibold text-teal-900 dark:text-teal-300">
              {message}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
