'use server';

import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { IncomingStatus, ItemUnit, StockKind } from '@/lib/types';

export interface SaveItemInput {
  id?: string;
  name: string;
  stock_kind: StockKind;
  unit: ItemUnit;
  yellow_threshold: number;
  red_threshold: number;
  is_active: boolean;
  incoming_status: IncomingStatus;
  incoming_qty: number | null;
  incoming_expected_date: string | null;
  incoming_note: string | null;
}

function revalidateAllViews() {
  revalidatePath('/depo');
  revalidatePath('/yonetim');
  revalidatePath('/hareketler');
  revalidatePath('/gunluk');
  revalidatePath('/malzemeler');
  revalidatePath('/diger');
  revalidatePath('/bildirimler');
}

export async function saveItemAction(
  input: SaveItemInput
): Promise<{ ok: boolean; error?: string }> {
  await requireAuthenticatedUser();

  const name = input.name.trim();
  if (!name) {
    return { ok: false, error: 'Malzeme adı boş olamaz.' };
  }

  const yellow = Math.round(Number(input.yellow_threshold) * 100) / 100;
  const red = Math.round(Number(input.red_threshold) * 100) / 100;

  if (!Number.isFinite(yellow) || !Number.isFinite(red) || yellow < 0 || red < 0) {
    return { ok: false, error: 'Eşik değerleri sıfır veya pozitif sayı olmalıdır.' };
  }

  if (red > yellow) {
    return {
      ok: false,
      error: 'Kırmızı (kritik) eşik, sarı (azalıyor) eşikten büyük olamaz.',
    };
  }

  const incomingQty =
    input.incoming_qty === null || input.incoming_qty === undefined
      ? null
      : Math.round(Number(input.incoming_qty) * 100) / 100;
  if (
    input.incoming_status !== 'none' &&
    incomingQty !== null &&
    (!Number.isFinite(incomingQty) || incomingQty <= 0)
  ) {
    return { ok: false, error: 'Beklenen tedarik miktarı sıfırdan büyük olmalı.' };
  }
  const incoming =
    input.incoming_status === 'none'
      ? {
          incoming_status: 'none' as const,
          incoming_qty: null,
          incoming_expected_date: null,
          incoming_note: null,
        }
      : {
          incoming_status: input.incoming_status,
          incoming_qty: incomingQty,
          incoming_expected_date: input.incoming_expected_date || null,
          incoming_note: input.incoming_note?.trim() || null,
        };

  const supabase = await createClient();

  if (input.id) {
    const { error } = await supabase
      .from('items')
      .update({
        name,
        stock_kind: input.stock_kind,
        unit: input.unit,
        yellow_threshold: yellow,
        red_threshold: red,
        is_active: input.is_active,
        ...incoming,
      })
      .eq('id', input.id);

    if (error) {
      return { ok: false, error: `Malzeme güncellenemedi: ${error.message}` };
    }
  } else {
    const { error } = await supabase.from('items').insert({
      name,
      stock_kind: input.stock_kind,
      unit: input.unit,
      yellow_threshold: yellow,
      red_threshold: red,
      is_active: input.is_active,
      ...incoming,
    });

    if (error) {
      return { ok: false, error: `Malzeme eklenemedi: ${error.message}` };
    }
  }

  revalidateAllViews();
  return { ok: true };
}

export async function deleteItemAction(
  itemId: string
): Promise<{ ok: boolean; error?: string }> {
  await requireAuthenticatedUser();
  const supabase = await createClient();

  const { error } = await supabase.from('items').delete().eq('id', itemId);

  if (error) {
    return { ok: false, error: `Malzeme silinemedi: ${error.message}` };
  }

  revalidateAllViews();
  return { ok: true };
}
