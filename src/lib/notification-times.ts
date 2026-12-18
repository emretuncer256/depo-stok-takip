// PostgreSQL time values may include seconds. The settings UI uses minutes.
export function normalizeClockTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/);
  return match ? `${match[1]}:${match[2]}` : null;
}

export function normalizeClockTimes(values: unknown): string[] | null {
  if (!Array.isArray(values) || values.length > 5) return null;
  const times: string[] = [];
  for (const value of values) {
    if (value === '') continue;
    const time = normalizeClockTime(value);
    if (!time || times.includes(time)) return null;
    times.push(time);
  }
  return times.sort();
}

export function nextAvailableClockTime(values: string[]): string {
  for (let hour = 9; hour < 33; hour++) {
    const time = `${String(hour % 24).padStart(2, '0')}:00`;
    if (!values.includes(time)) return time;
  }
  return '09:00';
}
