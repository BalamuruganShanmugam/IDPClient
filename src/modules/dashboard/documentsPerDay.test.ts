import { describe, expect, it } from 'vitest';
import { countDocumentsPerDay } from './documentsPerDay';

describe('countDocumentsPerDay', () => {
  const now = new Date(2026, 9, 15, 12, 0, 0);

  it('returns 7 buckets ending today and groups by local day', () => {
    const result = countDocumentsPerDay([
      { receivedAt: new Date(2026, 9, 15, 1).toISOString() },
      { receivedAt: new Date(2026, 9, 15, 23).toISOString() },
      { receivedAt: new Date(2026, 9, 13, 9).toISOString() },
    ], 7, now);
    expect(result).toHaveLength(7);
    expect(result.map((d) => d.count)).toEqual([0, 0, 0, 0, 1, 0, 2]);
  });

  it('ignores documents outside the window and invalid or missing dates', () => {
    const result = countDocumentsPerDay([
      { receivedAt: new Date(2026, 9, 1).toISOString() },
      { receivedAt: 'not-a-date' },
      {},
    ], 7, now);
    expect(result.every((d) => d.count === 0)).toBe(true);
  });
});
