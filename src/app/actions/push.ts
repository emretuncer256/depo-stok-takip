'use server';

import { getCurrentSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function savePushSubscriptionAction(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<{ ok: boolean; error?: string }> {
  const session = await getCurrentSession();
  if (!session || !session.profile) {
    return { ok: false, error: 'Oturum bulunamadı.' };
  }

  if (!input.endpoint || !input.p256dh || !input.auth) {
    return { ok: false, error: 'Eksik bildirim abonelik bilgisi.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: session.userId,
      endpoint: input.endpoint,
      keys: {
        p256dh: input.p256dh,
        auth: input.auth,
      },
    },
    { onConflict: 'endpoint' }
  );

  if (error) {
    return { ok: false, error: `Bildirim kaydı başarısız: ${error.message}` };
  }

  return { ok: true };
}

export async function removePushSubscriptionAction(
  endpoint: string
): Promise<{ ok: boolean; error?: string }> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, error: 'Oturum bulunamadı.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
    .eq('user_id', session.userId);

  if (error) {
    return { ok: false, error: `Abonelik kaldırılamadı: ${error.message}` };
  }

  return { ok: true };
}
