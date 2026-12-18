'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

interface NotificationSettingsInput {
  yellow_alert_times: string[];
  red_alert_times: string[];
  activity_digest_enabled: boolean;
  activity_digest_time: string;
  instant_yellow_enabled: boolean;
  instant_red_enabled: boolean;
  notify_managers: boolean;
  notify_keepers: boolean;
}

function normalizeTimes(values: string[]): string[] | null {
  if (!Array.isArray(values) || values.length > 5) return null;
  const filtered = values.filter((value) => value.trim());
  if (filtered.some((value) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))) {
    return null;
  }
  if (new Set(filtered).size !== filtered.length) return null;
  return filtered.sort();
}

export async function saveNotificationSettingsAction(
  input: NotificationSettingsInput
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await requireRole('manager');
  const yellowTimes = normalizeTimes(input.yellow_alert_times);
  const redTimes = normalizeTimes(input.red_alert_times);
  if (yellowTimes === null) {
    return { ok: false, error: 'Sarı uyarı saatleri geçersiz (en fazla 5).' };
  }
  if (redTimes === null) {
    return { ok: false, error: 'Kırmızı uyarı saatleri geçersiz (en fazla 5).' };
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.activity_digest_time)) {
    return { ok: false, error: 'Günlük özet saati geçerli değil.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('notification_settings')
    .update({
      yellow_alert_times: yellowTimes,
      red_alert_times: redTimes,
      activity_digest_enabled: input.activity_digest_enabled,
      activity_digest_time: input.activity_digest_time,
      instant_yellow_enabled: input.instant_yellow_enabled,
      instant_red_enabled: input.instant_red_enabled,
      notify_managers: input.notify_managers,
      notify_keepers: input.notify_keepers,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true);

  if (error) {
    return { ok: false, error: `Ayarlar kaydedilemedi: ${error.message}` };
  }

  revalidatePath('/bildirimler');
  revalidatePath('/diger');
  return { ok: true };
}
