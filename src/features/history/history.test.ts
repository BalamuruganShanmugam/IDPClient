import { describe, expect, it } from 'vitest';
import { fieldChangeLines, formatHistoryDate, mapLegacyCategory, normalizeHistoryEvent } from './utils/historyUtils';

describe('history utils', () => {
  it('uses the server category and normalises the canonical DTO', () => {
    const e = normalizeHistoryEvent({ eventType: 'FieldModified', category: 'UserAction', performedBy: 'Ann', timestamp: '2026-10-28T10:22:00Z', description: 'x', source: 'Review' }, 'd1', 0);
    expect(e.category).toBe('UserAction');
    expect(e.performedBy).toBe('Ann');
    expect(e.documentId).toBe('d1');
  });
  it('falls back to the legacy category only when the server omits it', () => {
    expect(normalizeHistoryEvent({ type: 'ExtractionCompleted', user: 'sys', occurredAt: 't' }, 'd', 0).category).toBe('Workflow');
    // A reviewer decision is a Review event, not an Error; real failures still map to Error.
    expect(mapLegacyCategory('ReviewRejected')).toBe('Review');
    expect(mapLegacyCategory('ReviewApproved')).toBe('Review');
    expect(mapLegacyCategory('ExportFailed')).toBe('Error');
    expect(mapLegacyCategory('ClassificationFailed')).toBe('Error');
  });
  it('renders field modifications from metadata', () => {
    const e = normalizeHistoryEvent({ eventType: 'FieldModified', category: 'UserAction', additionalMetadata: { fieldName: 'InvoiceNumber', oldValue: 'ABC123', newValue: 'ABC124' } }, 'd', 0);
    expect(fieldChangeLines(e)).toEqual(['InvoiceNumber: ABC123 → ABC124']);
  });
  it('formats dates enterprise style', () => {
    expect(formatHistoryDate('2026-10-28T10:22:00')).toBe('28-Oct-2026 10:22 AM');
  });
});
