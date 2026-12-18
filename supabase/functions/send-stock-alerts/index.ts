// Scheduled and event-driven Web Push delivery. Internal callers authenticate
// with CRON_SECRET; the public Data API cannot invoke the scheduler RPC.

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

interface ItemRow {
  id: string;
  name: string;
  yellow_threshold: number;
  red_threshold: number;
  is_active: boolean;
  incoming_status: 'none' | 'ordered' | 'procured';
}

interface StockLevelRow {
  item_id: string;
  current_stock: number;
}

interface SettingsRow {
  yellow_alert_times: string[];
  red_alert_times: string[];
  activity_digest_enabled: boolean;
  activity_digest_time: string;
  instant_yellow_enabled: boolean;
  instant_red_enabled: boolean;
  notify_managers: boolean;
  notify_keepers: boolean;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

interface OutboxRow {
  id: string;
  event_key: string;
  batch_id: string | null;
  event_type: 'red' | 'yellow' | 'daily';
  payload: {
    title?: string;
    body?: string;
    url?: string;
    items?: { id: string; name: string; stock: number; status: string }[];
  };
}

interface PushPayload {
  title: string;
  body: string;
  url: string;
}

function localClock(date = new Date()): string {
  return date.toLocaleTimeString('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function localDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function localDayStartIso(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00+03:00`).toISOString();
}

function makeDigest(
  level: 'red' | 'yellow',
  names: string[]
): PushPayload | null {
  if (names.length === 0) return null;
  const preview = names.slice(0, 4);
  const remaining = names.length - preview.length;
  const list = remaining > 0 ? `${preview.join(', ')} (+${remaining})` : preview.join(', ');
  return {
    title: level === 'red' ? 'Kritik stok uyarısı' : 'Azalan stok uyarısı',
    body: `${names.length} malzeme ${level === 'red' ? 'kritik' : 'azalıyor'}: ${list}`,
    url: '/yonetim',
  };
}

function makeTransitionPayload(
  eventType: 'red' | 'yellow',
  items: OutboxRow['payload']['items']
): PushPayload | null {
  if (!items?.length) return null;
  const names = [...new Set(items.map((item) => item.name))];
  const preview = names.slice(0, 4);
  const remaining = names.length - preview.length;
  const list = remaining > 0 ? `${preview.join(', ')} (+${remaining})` : preview.join(', ');
  return {
    title: eventType === 'red' ? 'Malzeme kritik seviyeye düştü' : 'Malzeme azalan seviyeye düştü',
    body: `${names.length} malzeme: ${list}`,
    url: '/yonetim',
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return Response.json({ error: 'Missing required Supabase or VAPID secrets.' }, { status: 500 });
  }

  let mode: 'scheduled' | 'dispatch' = 'scheduled';
  let batchId: string | null = null;
  try {
    const body = await req.json();
    if (body?.mode === 'dispatch') mode = 'dispatch';
    if (typeof body?.batchId === 'string') batchId = body.batchId;
  } catch {
    // Empty body means scheduled run.
  }
  if (mode === 'dispatch' && !batchId) {
    return Response.json({ error: 'batchId is required for dispatch.' }, { status: 400 });
  }

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:yonetim@yurtdepo.local',
    vapidPublicKey,
    vapidPrivateKey
  );

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: settings, error: settingsError } = await supabase
    .from('notification_settings')
    .select('*')
    .eq('id', true)
    .single<SettingsRow>();
  if (settingsError || !settings) {
    return Response.json({ error: settingsError?.message ?? 'Notification settings missing.' }, { status: 500 });
  }

  let queuedScheduleCount = 0;
  if (mode === 'scheduled') {
    const [{ data: items, error: itemsError }, { data: levels, error: levelsError }] =
      await Promise.all([
        supabase
          .from('items')
          .select('id, name, yellow_threshold, red_threshold, is_active, incoming_status')
          .eq('is_active', true)
          .returns<ItemRow[]>(),
        supabase
          .from('stock_levels')
          .select('item_id, current_stock')
          .returns<StockLevelRow[]>(),
      ]);
    if (itemsError || levelsError) {
      return Response.json({ error: itemsError?.message ?? levelsError?.message }, { status: 500 });
    }

    const stockByItem = new Map(
      (levels ?? []).map((level) => [level.item_id, Number(level.current_stock)])
    );
    const eligible = (items ?? []).filter((item) => item.incoming_status === 'none');
    const redNames: string[] = [];
    const yellowNames: string[] = [];
    for (const item of eligible) {
      const stock = stockByItem.get(item.id) ?? 0;
      if (stock < Number(item.red_threshold)) redNames.push(item.name);
      else if (stock < Number(item.yellow_threshold)) yellowNames.push(item.name);
    }

    const now = new Date();
    const clock = localClock(now);
    const dateKey = localDateKey(now);
    const due: { event_key: string; event_type: 'red' | 'yellow' | 'daily'; payload: PushPayload }[] = [];
    if (settings.red_alert_times.some((time) => time.slice(0, 5) === clock)) {
      const digest = makeDigest('red', redNames);
      if (digest) due.push({ event_key: `scheduled:${dateKey}:${clock}:red`, event_type: 'red', payload: digest });
    }
    if (settings.yellow_alert_times.some((time) => time.slice(0, 5) === clock)) {
      const digest = makeDigest('yellow', yellowNames);
      if (digest) due.push({ event_key: `scheduled:${dateKey}:${clock}:yellow`, event_type: 'yellow', payload: digest });
    }

    if (
      settings.activity_digest_enabled &&
      settings.activity_digest_time.slice(0, 5) === clock
    ) {
      const { data: todaysMovements, error: movementsError } = await supabase
        .from('movements')
        .select('id, item_id, type')
        .gte('created_at', localDayStartIso(dateKey));
      if (movementsError) {
        return Response.json({ error: movementsError.message }, { status: 500 });
      }
      if (todaysMovements && todaysMovements.length > 0) {
        const entries = todaysMovements.filter((movement) => movement.type === 'in').length;
        const usages = todaysMovements.filter((movement) => movement.type === 'out').length;
        const productCount = new Set(todaysMovements.map((movement) => movement.item_id)).size;
        due.push({
          event_key: `scheduled:${dateKey}:${clock}:daily`,
          event_type: 'daily',
          payload: {
            title: 'Günlük depo özeti',
            body: `${todaysMovements.length} hareket · ${entries} giriş · ${usages} kullanım · ${productCount} malzeme`,
            url: '/gunluk',
          },
        });
      }
    }

    for (const event of due) {
      const { data, error } = await supabase
        .from('notification_outbox')
        .upsert(
          {
            event_key: event.event_key,
            event_type: event.event_type,
            payload: event.payload,
          },
          { onConflict: 'event_key', ignoreDuplicates: true }
        )
        .select('id');
      if (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
      queuedScheduleCount += data?.length ?? 0;
    }
  }

  let outboxQuery = supabase
    .from('notification_outbox')
    .select('id, event_key, batch_id, event_type, payload')
    .is('sent_at', null)
    .order('created_at', { ascending: true })
    .limit(200);
  if (mode === 'dispatch') outboxQuery = outboxQuery.eq('batch_id', batchId);
  const { data: outbox, error: outboxError } = await outboxQuery.returns<OutboxRow[]>();
  if (outboxError) {
    return Response.json({ error: outboxError.message }, { status: 500 });
  }
  if (!outbox?.length) {
    return Response.json({ mode, sent: 0, queued: queuedScheduleCount, reason: 'nothing_due' });
  }

  const roleFilters: string[] = [];
  if (settings.notify_managers) roleFilters.push('manager');
  if (settings.notify_keepers) roleFilters.push('keeper');
  const { data: profiles, error: profilesError } = roleFilters.length
    ? await supabase.from('profiles').select('user_id').in('role', roleFilters)
    : { data: [], error: null };
  if (profilesError) return Response.json({ error: profilesError.message }, { status: 500 });
  const userIds = (profiles ?? []).map((profile) => profile.user_id);

  const { data: subscriptions, error: subscriptionsError } = userIds.length
    ? await supabase
        .from('push_subscriptions')
        .select('id, endpoint, keys')
        .in('user_id', userIds)
        .returns<SubscriptionRow[]>()
    : { data: [], error: null };
  if (subscriptionsError) {
    return Response.json({ error: subscriptionsError.message }, { status: 500 });
  }

  const groups = new Map<string, { eventType: OutboxRow['event_type']; rows: OutboxRow[] }>();
  for (const row of outbox) {
    const groupKey = row.batch_id && row.event_type !== 'daily'
      ? `${row.batch_id}:${row.event_type}`
      : row.event_key;
    const group = groups.get(groupKey) ?? { eventType: row.event_type, rows: [] };
    group.rows.push(row);
    groups.set(groupKey, group);
  }

  let sentCount = 0;
  let failedCount = 0;
  const expiredIds = new Set<string>();
  const completedIds: string[] = [];
  for (const group of groups.values()) {
    const first = group.rows[0];
    const allItems = group.rows.flatMap((row) => row.payload.items ?? []);
    const transition = makeTransitionPayload(
      group.eventType === 'red' ? 'red' : 'yellow',
      allItems
    );
    const payload: PushPayload =
      group.eventType === 'daily' || !transition
        ? {
            title: first.payload.title ?? 'Yurt depo bildirimi',
            body: first.payload.body ?? 'Depo verilerini kontrol edin.',
            url: first.payload.url ?? '/yonetim',
          }
        : transition;

    let groupFailed = false;
    for (const subscription of subscriptions ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: subscription.keys },
          JSON.stringify(payload)
        );
        sentCount++;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) expiredIds.add(subscription.id);
        else groupFailed = true;
      }
    }

    if (groupFailed) failedCount++;
    else completedIds.push(...group.rows.map((row) => row.id));
  }

  if (expiredIds.size > 0) {
    await supabase.from('push_subscriptions').delete().in('id', [...expiredIds]);
  }
  if (completedIds.length > 0) {
    await supabase
      .from('notification_outbox')
      .update({ sent_at: new Date().toISOString(), last_error: null })
      .in('id', completedIds);
  }
  if (failedCount > 0) {
    await supabase
      .from('notification_outbox')
      .update({ attempts: 1, last_error: 'One or more push deliveries failed.' })
      .in('id', outbox.filter((row) => !completedIds.includes(row.id)).map((row) => row.id));
  }

  return Response.json({
    mode,
    queued: queuedScheduleCount,
    sent: sentCount,
    pendingRetryGroups: failedCount,
    removedExpired: expiredIds.size,
  });
});
