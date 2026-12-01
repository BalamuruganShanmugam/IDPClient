// S-011 display rules shared by Home, Monitor and Analytics.

/** Tooltip on every STP figure (R9.8). */
export const STP_TOOLTIP = 'Completed with no corrections';

export const NO_DATA = '—';
export const NO_DATA_NOTE = 'No data in this period';

/** A 0-100 rate as "71%", or "—" when there is no data (R9.7). */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? NO_DATA : `${Math.round(rate * 10) / 10}%`;
}

export type Delta = { text: string; tone: 'up' | 'dn' | 'flat' };

/** Documents today vs yesterday (R1.2). More documents is shown as up. */
export function documentsDelta(today: number, yesterday: number): Delta {
  const diff = today - yesterday;
  if (diff === 0) return { text: 'Same as yesterday', tone: 'flat' };
  return { text: `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} vs yesterday`, tone: diff > 0 ? 'up' : 'dn' };
}

/** STP change in points this week (R1.2). Null when either period has no data. */
export function stpDelta(current: number | null, previous: number | null): Delta | null {
  if (current === null || previous === null) return null;
  const diff = Math.round((current - previous) * 10) / 10;
  if (diff === 0) return { text: 'No change this week', tone: 'flat' };
  return { text: `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} pts this week`, tone: diff > 0 ? 'up' : 'dn' };
}

/** Average time change: faster is an improvement (R1.2). */
export function durationDelta(current: number | null, previous: number | null): Delta | null {
  if (current === null || previous === null) return null;
  const diff = Math.round(current - previous);
  if (diff === 0) return { text: 'Same as last week', tone: 'flat' };
  return diff < 0 ? { text: `▼ ${Math.abs(diff)}s faster`, tone: 'up' } : { text: `▲ ${diff}s slower`, tone: 'dn' };
}

export function formatSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return NO_DATA;
  const s = Math.round(seconds);
  if (s < 600) return `${s}s`;
  const minutes = Math.round(s / 60);
  return minutes < 120 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;
}

/** Bar colour for a field's correction share (R10.2). */
export function correctionColor(share: number | null): string | undefined {
  if (share === null) return undefined;
  if (share >= 25) return 'var(--bad)';
  if (share >= 10) return 'var(--warn)';
  return undefined;
}

/** Bucket label: weekday for daily points, "-Nh"/"now" for hourly points (UTC). */
export function bucketLabels(buckets: string[], interval: 'hour' | 'day'): string[] {
  if (interval === 'hour') return buckets.map((_, index) => (index === buckets.length - 1 ? 'now' : `-${buckets.length - 1 - index}h`));
  const days = buckets.length > 7;
  return buckets.map((bucket) => {
    const date = new Date(bucket);
    return days
      ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
      : date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  });
}

export function shortId(id: string): string {
  return id.length > 9 ? id.slice(0, 9) : id;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
