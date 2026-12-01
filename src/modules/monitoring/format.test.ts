import { describe, expect, it } from 'vitest';
import { bucketLabels, correctionColor, documentsDelta, durationDelta, formatRate, formatSeconds, stpDelta } from './format';

describe('S-011 display rules', () => {
  it('formats rates and the no-data dash', () => {
    expect(formatRate(71)).toBe('71%');
    expect(formatRate(66.7)).toBe('66.7%');
    expect(formatRate(null)).toBe('—');
  });

  it('colours deltas: more documents, higher STP and faster time are improvements', () => {
    expect(documentsDelta(5, 7)).toEqual({ text: '▼ 2 vs yesterday', tone: 'dn' });
    expect(documentsDelta(3, 3).tone).toBe('flat');
    expect(stpDelta(60, 62.5)).toEqual({ text: '▼ 2.5 pts this week', tone: 'dn' });
    expect(stpDelta(60, null)).toBeNull();
    expect(durationDelta(200, 150)).toEqual({ text: '▲ 50s slower', tone: 'dn' });
    expect(durationDelta(100, 150)).toEqual({ text: '▼ 50s faster', tone: 'up' });
  });

  it('uses the correction colour thresholds (R10.2)', () => {
    expect(correctionColor(25)).toBe('var(--bad)');
    expect(correctionColor(24.9)).toBe('var(--warn)');
    expect(correctionColor(10)).toBe('var(--warn)');
    expect(correctionColor(9.9)).toBeUndefined();
  });

  it('labels hourly points from -6h to now and daily points by UTC weekday', () => {
    const hours = Array.from({ length: 7 }, (_, i) => `2026-11-26T0${i}:00:00Z`);
    expect(bucketLabels(hours, 'hour')).toEqual(['-6h', '-5h', '-4h', '-3h', '-2h', '-1h', 'now']);
    expect(bucketLabels(['2026-11-26T00:00:00Z'], 'day')).toEqual(['Thu']);
  });

  it('shows seconds, then minutes', () => {
    expect(formatSeconds(160)).toBe('160s');
    expect(formatSeconds(1800)).toBe('30 min');
    expect(formatSeconds(null)).toBe('—');
  });
});
