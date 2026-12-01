import { describe, expect, it } from 'vitest';
import { countDocumentsPerDay } from '@/modules/dashboard/documentsPerDay';
import { resolveConfidence, resolveReceivedAt, resolveUpdatedAt } from './documentFields';

// Shapes taken from a real GET /api/v1/documents response.
const apiDoc = (createdAt: string, uploadedAtUtc: string) => ({
  createdAt, uploadedAtUtc, updatedAtUtc: '2026-10-30T17:18:28.857488+00:00', extractionConfidence: 85,
});

describe('document field resolvers', () => {
  it('reads the API date and confidence field names', () => {
    const doc = apiDoc('2026-10-30T17:12:07.1111157Z', '2026-10-30T17:12:07.1110891+00:00');
    expect(resolveReceivedAt(doc)).toBe('2026-10-30T17:12:07.111Z');
    expect(resolveUpdatedAt(doc)).toBe('2026-10-30T17:18:28.857Z');
    expect(resolveConfidence(doc)).toBe(85);
  });

  it('skips the .NET default createdAt (0001-01-01) and uses uploadedAtUtc', () => {
    const doc = apiDoc('0001-01-01T00:00:00Z', '2026-10-30T15:54:04.2308858+00:00');
    expect(resolveReceivedAt(doc)).toBe('2026-10-30T15:54:04.230Z');
  });

  it('still honours legacy receivedAt / confidence and prefers them', () => {
    expect(resolveReceivedAt({ receivedAt: '2026-10-11T09:30:00.000Z', createdAt: '2026-10-30T00:00:00Z' })).toBe('2026-10-11T09:30:00.000Z');
    expect(resolveConfidence({ confidence: 90, extractionConfidence: 85 })).toBe(90);
  });

  it('returns undefined (never 0 or "now") when nothing usable is present', () => {
    expect(resolveReceivedAt({})).toBeUndefined();
    expect(resolveReceivedAt({ createdAt: '0001-01-01T00:00:00Z', uploadedAtUtc: 'bad' })).toBeUndefined();
    expect(resolveConfidence({})).toBeUndefined();
    expect(resolveConfidence({ extractionConfidence: Number.NaN })).toBeUndefined();
  });

  it('counts API documents on the dashboard chart by their uploaded day', () => {
    const now = new Date('2026-10-30T20:00:00.000Z');
    const docs = [
      apiDoc('2026-10-30T17:16:09.9753935Z', '2026-10-30T17:16:09.9753624+00:00'),
      apiDoc('2026-10-30T17:12:07.1111157Z', '2026-10-30T17:12:07.1110891+00:00'),
      apiDoc('0001-01-01T00:00:00Z', '2026-10-30T15:54:04.2308858+00:00'),
    ];
    const total = countDocumentsPerDay(docs, 7, now).reduce((sum, day) => sum + day.count, 0);
    expect(total).toBe(3);
  });
});
