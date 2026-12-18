export interface BatchQuantityEntry {
  itemId: string;
  amount: number;
}

export type BatchValidation =
  | { ok: true; entries: BatchQuantityEntry[] }
  | { ok: false; error: string };

export function normalizeBatchEntries(input: unknown): BatchValidation {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: 'En az bir malzeme miktarı girin.' };
  }
  if (input.length > 100) {
    return { ok: false, error: 'Tek işlemde en fazla 100 malzeme kaydedilebilir.' };
  }

  const entries: BatchQuantityEntry[] = [];
  for (const value of input) {
    if (!value || typeof value !== 'object') {
      return { ok: false, error: 'Malzeme miktarı geçersiz.' };
    }
    const row = value as Record<string, unknown>;
    const itemId = typeof row.itemId === 'string' ? row.itemId : '';
    const rawAmount = Number(row.amount);
    if (!itemId || !Number.isFinite(rawAmount) || rawAmount <= 0) {
      return { ok: false, error: 'Her malzeme için sıfırdan büyük geçerli miktar girin.' };
    }
    entries.push({
      itemId,
      amount: Math.round(rawAmount * 100) / 100,
    });
  }

  if (entries.some((entry) => entry.amount <= 0)) {
    return { ok: false, error: 'Miktar en az 0,01 olmalıdır.' };
  }
  if (new Set(entries.map((entry) => entry.itemId)).size !== entries.length) {
    return { ok: false, error: 'Aynı malzeme toplu işlemde bir kez yer alabilir.' };
  }

  // A consistent row order reduces deadlock risk for overlapping batches.
  entries.sort((left, right) => left.itemId.localeCompare(right.itemId));
  return { ok: true, entries };
}
