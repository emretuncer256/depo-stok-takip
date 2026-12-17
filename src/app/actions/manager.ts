'use server';

import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { ItemUnit, StockKind } from '@/lib/types';

export interface SaveItemInput {
  id?: string;
  name: string;
  stock_kind: StockKind;
  unit: ItemUnit;
  yellow_threshold: number;
  red_threshold: number;
  is_active: boolean;
}

function revalidateAllViews() {
  revalidatePath('/depo');
  revalidatePath('/yonetim');
  revalidatePath('/hareketler');
  revalidatePath('/urunler');
}

export async function saveItemAction(
  input: SaveItemInput
): Promise<{ ok: boolean; error?: string }> {
  await requireAuthenticatedUser();

  const name = input.name.trim();
  if (!name) {
    return { ok: false, error: 'Ürün adı boş olamaz.' };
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
      })
      .eq('id', input.id);

    if (error) {
      return { ok: false, error: `Ürün güncellenemedi: ${error.message}` };
    }
  } else {
    const { error } = await supabase.from('items').insert({
      name,
      stock_kind: input.stock_kind,
      unit: input.unit,
      yellow_threshold: yellow,
      red_threshold: red,
      is_active: input.is_active,
    });

    if (error) {
      return { ok: false, error: `Ürün eklenemedi: ${error.message}` };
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
    return { ok: false, error: `Ürün silinemedi: ${error.message}` };
  }

  revalidateAllViews();
  return { ok: true };
}
