import { resolveReceivedAt } from '@/modules/document-repository/documentFields';

export type DailyCount = { label: string; count: number };

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** Counts documents per local calendar day for the last `days` days; the last entry is today. */
export function countDocumentsPerDay(documents: Array<Parameters<typeof resolveReceivedAt>[0]>, days = 7, now = new Date()): DailyCount[] {
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - index));
    return { date, count: 0 };
  });
  const byKey = new Map(buckets.map((bucket) => [dayKey(bucket.date), bucket]));

  documents.forEach((document) => {
    const iso = resolveReceivedAt(document);
    if (!iso) return;
    const received = new Date(iso);
    const bucket = byKey.get(dayKey(received));
    if (bucket) bucket.count += 1;
  });

  return buckets.map(({ date, count }) => ({ label: date.toLocaleDateString(undefined, { weekday: 'short' }), count }));
}
