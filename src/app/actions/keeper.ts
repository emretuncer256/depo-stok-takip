'use server';

import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/lib/auth';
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
  revalidatePath('/urunler');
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
  const { error } = await supabase.from('movements').insert({
    item_id: input.itemId,
    qty: signedQty,
    type: input.type,
    note: trimmedNote,
    created_by: userId,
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

  revalidateAllViews();
  return { ok: true };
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
