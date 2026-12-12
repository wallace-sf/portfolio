export function formatDuration(
  startAt: string,
  locale: string,
  endAt?: string | null,
): string {
  const start = new Date(startAt);
  const end = endAt ? new Date(endAt) : new Date();
  // UTC, like the stored dates, so the local timezone can't shift a month.
  // Both the start and the end month count, as LinkedIn does (Oct–May = 8 months).
  const totalMonths =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth()) +
    1;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const fmt = (value: number, unit: 'year' | 'month') =>
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'long',
    }).format(value);

  const parts: string[] = [];
  if (years > 0) parts.push(fmt(years, 'year'));
  if (months > 0) parts.push(fmt(months, 'month'));
  return parts.join(' ') || fmt(1, 'month');
}
