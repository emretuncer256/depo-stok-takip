'use server';

import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/lib/auth';
import { normalizeBatchEntries } from '@/lib/batch';
import { createClient } from '@/lib/supabase/server';
import type { MovementType } from '@/lib/types';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function revalidateAllViews() {
  revalidatePath('/depo');
  revalidatePath('/yonetim');
  revalidatePath('/hareketler');
  revalidatePath('/gunluk');
  revalidatePath('/urunler');
  revalidatePath('/diger');
  revalidatePath('/bildirimler');
}

export async function recordMovementAction(input: {
  itemId: string;
  type: MovementType;
  amount: number;
  adjustDirection?: 'add' | 'remove';
  note?: string;
}): Promise<ActionResult> {
  const { userId } = await requireAuthenticatedUser();

  const rawAmount = Number(input.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    return { ok: false, error: 'Geçerli ve sıfırdan büyük bir miktar girin.' };
  }

  const normalizedAmount = Math.round(rawAmount * 100) / 100;
  let signedQty = normalizedAmount;

  if (input.type === 'out') {
    signedQty = -normalizedAmount;
  } else if (input.type === 'adjust') {
    signedQty =
      input.adjustDirection === 'remove' ? -normalizedAmount : normalizedAmount;
  }

  const trimmedNote = input.note?.trim() || null;

  const supabase = await createClient();
  const batchId = crypto.randomUUID();
  const { error } = await supabase.from('movements').insert({
    item_id: input.itemId,
    qty: signedQty,
    type: input.type,
    note: trimmedNote,
    created_by: userId,
    batch_id: batchId,
  });

  if (error) {
    if (
      error.message.includes('Stok sıfırın altına düşemez') ||
      error.code === '23514'
    ) {
      return {
        ok: false,
        error: 'Mevcut stoktan fazla çıkış yapılamaz (stok sıfırın altına düşemez).',
      };
    }
    return { ok: false, error: `Kayıt başarısız: ${error.message}` };
  }

  await dispatchBatchNotifications(batchId);
  revalidateAllViews();
  return { ok: true };
}

export async function recordMovementBatchAction(input: {
  type: 'in' | 'out';
  entries: { itemId: string; amount: number }[];
  note?: string;
}): Promise<ActionResult> {
  const { userId } = await requireAuthenticatedUser();
  const normalized = normalizeBatchEntries(input.entries);
  if (!normalized.ok) return { ok: false, error: normalized.error };
  const entries = normalized.entries;

  const supabase = await createClient();
  const itemIds = entries.map((entry) => entry.itemId);
  const [{ data: items, error: itemsError }, { data: levels, error: levelsError }] =
    await Promise.all([
      supabase.from('items').select('id, name, is_active').in('id', itemIds),
      supabase.from('stock_levels').select('item_id, current_stock').in('item_id', itemIds),
    ]);

  if (itemsError || levelsError) {
    return { ok: false, error: 'Ürün stokları doğrulanamadı. Tekrar deneyin.' };
  }

  const itemMap = new Map((items ?? []).map((item) => [item.id, item]));
  const stockMap = new Map(
    (levels ?? []).map((level) => [level.item_id, Number(level.current_stock)])
  );
  for (const entry of entries) {
    const item = itemMap.get(entry.itemId);
    if (!item || !item.is_active) {
      return { ok: false, error: 'Seçilen ürünlerden biri silinmiş veya pasif.' };
    }
    if (
      input.type === 'out' &&
      entry.amount > (stockMap.get(entry.itemId) ?? 0)
    ) {
      return {
        ok: false,
        error: `${item.name}: çıkış miktarı mevcut stoktan fazla.`,
      };
    }
  }

  const batchId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const note = input.note?.trim().slice(0, 120) || null;
  const { error } = await supabase.from('movements').insert(
    entries.map((entry) => ({
      item_id: entry.itemId,
      qty: input.type === 'out' ? -entry.amount : entry.amount,
      type: input.type,
      note,
      created_by: userId,
      created_at: createdAt,
      batch_id: batchId,
    }))
  );

  if (error) {
    if (error.code === '23514') {
      return {
        ok: false,
        error: 'Stok eşzamanlı değişti; miktarları kontrol edip tekrar deneyin.',
      };
    }
    return { ok: false, error: `Toplu kayıt başarısız: ${error.message}` };
  }

  await dispatchBatchNotifications(batchId);
  revalidateAllViews();
  return { ok: true };
}

async function dispatchBatchNotifications(batchId: string) {
  const functionUrl = process.env.STOCK_ALERTS_FUNCTION_URL;
  const secret = process.env.CRON_SECRET;
  if (!functionUrl || !secret) return;

  try {
    await fetch(functionUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ mode: 'dispatch', batchId }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // The durable outbox will be retried by the next scheduled notification run.
  }
}

export async function undoMovementAction(
  movementId: string
): Promise<ActionResult> {
  await requireAuthenticatedUser();
  const supabase = await createClient();

  const { data: deleted, error } = await supabase
    .from('movements')
    .delete()
    .eq('id', movementId)
    .select('id')
    .maybeSingle();

  if (error) {
    if (error.message.includes('sıfırın altına düşer') || error.code === '23514') {
      return {
        ok: false,
        error: 'Bu giriş silinirse stok sıfırın altına düşeceği için silinemez.',
      };
    }
    return { ok: false, error: `Silme başarısız: ${error.message}` };
  }

  if (!deleted) {
    return {
      ok: false,
      error: 'Hareket kaydı bulunamadı veya silinemedi.',
    };
  }

  revalidateAllViews();
  return { ok: true };
}
