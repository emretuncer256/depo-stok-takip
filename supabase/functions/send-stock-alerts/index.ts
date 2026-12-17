// Supabase Edge Function: sends daily/scheduled Web Push digests to managers.
// Deploy with: supabase functions deploy send-stock-alerts --no-verify-jwt
// (Protected by CRON_SECRET Bearer header check below.)

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

interface ItemRow {
  id: string;
  name: string;
  yellow_threshold: number;
  red_threshold: number;
  is_active: boolean;
}

interface StockLevelRow {
  item_id: string;
  current_stock: number;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function buildDigest(
  level: 'red' | 'yellow',
  names: string[]
): { title: string; body: string; url: string } | null {
  if (names.length === 0) return null;

  const preview = names.slice(0, 4);
  const remaining = names.length - preview.length;
  const listText =
    remaining > 0 ? `${preview.join(', ')} (+${remaining})` : preview.join(', ');

  return {
    title: level === 'red' ? 'Kritik Stok Uyarısı' : 'Azalan Stok Uyarısı',
    body: `${names.length} ürün ${level === 'red' ? 'kritik' : 'azalıyor'}: ${listText}`,
    url: '/yonetim',
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const cronSecret = Deno.env.get('CRON_SECRET');
  const authHeader = req.headers.get('authorization');
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject =
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:yonetim@yurtdepo.local';

  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    !vapidPublicKey ||
    !vapidPrivateKey
  ) {
    return Response.json(
      { error: 'Missing required Supabase or VAPID environment secrets.' },
      { status: 500 }
    );
  }

  let mode: 'morning' | 'red_only' = 'morning';
  try {
    const body = await req.json();
    if (body?.mode === 'red_only') {
      mode = 'red_only';
    }
  } catch {
    // Default to morning if body is empty
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const [
    { data: items, error: itemsErr },
    { data: levels, error: levelsErr },
    { data: managers, error: managersErr },
  ] = await Promise.all([
    supabase
      .from('items')
      .select('id, name, yellow_threshold, red_threshold, is_active')
      .eq('is_active', true)
      .returns<ItemRow[]>(),
    supabase
      .from('stock_levels')
      .select('item_id, current_stock')
      .returns<StockLevelRow[]>(),
    supabase
      .from('profiles')
      .select('user_id')
      .eq('role', 'manager')
      .returns<{ user_id: string }[]>(),
  ]);

  if (itemsErr || levelsErr || managersErr) {
    return Response.json(
      {
        error:
          itemsErr?.message ??
          levelsErr?.message ??
          managersErr?.message ??
          'Database query failed',
      },
      { status: 500 }
    );
  }

  const levelMap = new Map<string, number>(
    (levels ?? []).map((l: StockLevelRow) => [l.item_id, Number(l.current_stock)])
  );

  const redNames: string[] = [];
  const yellowNames: string[] = [];

  for (const item of items ?? []) {
    const stock = levelMap.get(item.id) ?? 0;
    const redThreshold = Number(item.red_threshold);
    const yellowThreshold = Number(item.yellow_threshold);

    // Strictly mutually exclusive: red items never appear in yellow
    if (stock < redThreshold) {
      redNames.push(item.name);
    } else if (stock < yellowThreshold) {
      yellowNames.push(item.name);
    }
  }

  const notifications = [
    buildDigest('red', redNames),
    mode === 'morning' ? buildDigest('yellow', yellowNames) : null,
  ].filter((n): n is NonNullable<typeof n> => n !== null);

  if (notifications.length === 0) {
    return Response.json({ sent: 0, mode, reason: 'no_low_items' });
  }

  const managerIds = (managers ?? []).map((m) => m.user_id);
  if (managerIds.length === 0) {
    return Response.json({ sent: 0, mode, reason: 'no_managers' });
  }

  const { data: subs, error: subsErr } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, keys')
    .in('user_id', managerIds)
    .returns<SubscriptionRow[]>();

  if (subsErr) {
    return Response.json({ error: subsErr.message }, { status: 500 });
  }

  let sentCount = 0;
  const expiredIds = new Set<string>();

  for (const sub of subs ?? []) {
    if (expiredIds.has(sub.id)) continue;

    for (const payload of notifications) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          JSON.stringify(payload)
        );
        sentCount++;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          expiredIds.add(sub.id);
          break;
        }
      }
    }
  }

  if (expiredIds.size > 0) {
    await supabase
      .from('push_subscriptions')
      .delete()
      .in('id', [...expiredIds]);
  }

  return Response.json({
    mode,
    digests: notifications.length,
    sent: sentCount,
    removedExpired: expiredIds.size,
  });
});
