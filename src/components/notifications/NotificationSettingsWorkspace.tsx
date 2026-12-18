'use client';

import { useState } from 'react';
import { saveNotificationSettingsAction } from '@/app/actions/notifications';
import { PwaInstallAndPushCard } from '@/components/pwa/PwaInstallAndPushCard';
import type { NotificationSettings } from '@/lib/types';
import { nextAvailableClockTime } from '@/lib/notification-times';

function TimeList({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <fieldset className="rounded-2xl border border-stone-200 p-4 dark:border-stone-700">
      <legend className="px-1 text-sm font-bold text-stone-900 dark:text-stone-100">
        {label}
      </legend>
      <div className="space-y-2">
        {values.map((value, index) => (
          <div key={`${label}-${index}`} className="flex items-center gap-2">
            <input
              type="time"
              value={value}
              onChange={(event) =>
                onChange(values.map((current, i) => i === index ? event.target.value : current))
              }
              aria-label={`${label}, saat ${index + 1}`}
              className="min-h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
            <button
              type="button"
              onClick={() => onChange(values.filter((_, i) => i !== index))}
              aria-label={`${label} saatini kaldır`}
              className="min-h-11 min-w-11 rounded-xl border border-stone-200 text-lg font-bold text-stone-600 dark:border-stone-700 dark:text-stone-300"
            >
              −
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={values.length >= 5}
        onClick={() => onChange([...values, nextAvailableClockTime(values)])}
        className="mt-3 min-h-10 rounded-lg px-2 text-xs font-bold text-teal-900 disabled:opacity-40 dark:text-teal-200"
      >
        + Saat ekle
      </button>
      {values.length === 0 ? (
        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
          Zamanlanmış uyarı kapalı.
        </p>
      ) : null}
    </fieldset>
  );
}

export function NotificationSettingsWorkspace({
  initialSettings,
  isManager,
}: {
  initialSettings: NotificationSettings | null;
  isManager: boolean;
}) {
  const [settings, setSettings] = useState<NotificationSettings>(
    initialSettings ?? {
      yellow_alert_times: [],
      red_alert_times: [],
      activity_digest_enabled: false,
      activity_digest_time: '18:30',
      instant_yellow_enabled: false,
      instant_red_enabled: false,
      notify_managers: true,
      notify_keepers: false,
    }
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    const result = await saveNotificationSettingsAction(settings);
    setSaving(false);
    setMessage(result.ok ? 'Bildirim ayarları kaydedildi.' : result.error ?? 'Kaydedilemedi.');
  }

  function update<K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K]
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-4">
      <PwaInstallAndPushCard showPushControls />

      {!isManager ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm leading-relaxed text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
          Zamanlama ve bildirim alıcılarını yalnızca yönetici değiştirebilir. Bu cihazdaki bildirim aboneliğini yukarıdan açıp kapatabilirsiniz.
        </div>
      ) : null}

      {isManager ? (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-3 text-xs leading-relaxed text-teal-950 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
            Varsayılanlar: sarı 09:00; kırmızı 09:00, 13:00 ve 18:00; işlem özeti 18:30. Saatler Türkiye saatidir. Tedarik bekleyen malzemeler stok uyarılarına girmez.
          </div>

          <TimeList
            label="Sarı stok uyarısı"
            values={settings.yellow_alert_times}
            onChange={(values) => update('yellow_alert_times', values)}
          />
          <TimeList
            label="Kırmızı stok uyarısı"
            values={settings.red_alert_times}
            onChange={(values) => update('red_alert_times', values)}
          />

          <fieldset className="flex flex-col gap-2 rounded-2xl border border-stone-200 p-4 dark:border-stone-700">
            <legend className="px-1 text-sm font-bold text-stone-900 dark:text-stone-100">
              Anlık bildirimler
            </legend>
            <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800 dark:text-stone-200">
              <input
                type="checkbox"
                checked={settings.instant_red_enabled}
                onChange={(event) => update('instant_red_enabled', event.target.checked)}
                className="h-5 w-5 accent-red-700"
              />
              Toplu işlem malzemeyi kırmızı seviyeye düşürürse haber ver
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800 dark:text-stone-200">
              <input
                type="checkbox"
                checked={settings.instant_yellow_enabled}
                onChange={(event) => update('instant_yellow_enabled', event.target.checked)}
                className="h-5 w-5 accent-amber-600"
              />
              Toplu işlem malzemeyi sarı seviyeye düşürürse haber ver
            </label>
          </fieldset>

          <fieldset className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 rounded-2xl border border-stone-200 p-4 dark:border-stone-700">
            <legend className="px-1 text-sm font-bold text-stone-900 dark:text-stone-100">
              Günlük işlem özeti
            </legend>
            <label htmlFor="activity-digest" className="text-sm text-stone-800 dark:text-stone-200">
              O gün giriş veya kullanım kaydı varsa gönder
            </label>
            <input
              id="activity-digest"
              type="checkbox"
              checked={settings.activity_digest_enabled}
              onChange={(event) => update('activity_digest_enabled', event.target.checked)}
              className="h-5 w-5 accent-teal-800"
            />
            <label htmlFor="activity-digest-time" className="text-xs font-semibold text-stone-600 dark:text-stone-400">
              Gönderim saati
            </label>
            <input
              id="activity-digest-time"
              type="time"
              disabled={!settings.activity_digest_enabled}
              value={settings.activity_digest_time.slice(0, 5)}
              onChange={(event) => update('activity_digest_time', event.target.value)}
              className="min-h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm disabled:opacity-50 dark:border-stone-700 dark:bg-stone-950"
            />
          </fieldset>

          <fieldset className="flex flex-col gap-2 rounded-2xl border border-stone-200 p-4 dark:border-stone-700">
            <legend className="px-1 text-sm font-bold text-stone-900 dark:text-stone-100">
              Bildirimi alacak roller
            </legend>
            {([
              ['notify_managers', 'Yöneticiler'],
              ['notify_keepers', 'Depo sorumluları'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex min-h-10 items-center gap-3 text-sm text-stone-800 dark:text-stone-200">
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(event) => update(key, event.target.checked)}
                  className="h-5 w-5 accent-teal-800"
                />
                {label}
              </label>
            ))}
          </fieldset>

          {message ? (
            <p role="status" className="text-sm font-semibold text-stone-700 dark:text-stone-300">
              {message}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 rounded-xl bg-teal-800 px-4 text-sm font-bold text-white disabled:opacity-50 dark:bg-teal-700"
          >
            {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
