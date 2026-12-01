// WP-CS004R-03: compatibility layer tests. New tests for new code; the WP-01
// characterization suite must stay green UNMODIFIED (protected behavior frozen).
import { describe, expect, it } from 'vitest';
import { buildSyntheticFieldId, findFieldById, toSelectedFieldState } from '../../mappers/fieldIdentity';
import { scaleBoundsToNormalized } from '../../services/HighlightService';
import type { ExtractionField } from '../../types/review';

const legacyField = { fieldName: 'TotalAmount', fieldValue: '99', confidence: 92, pageNumber: 2, source: 'field' };
const reviewField: ExtractionField = {
  fieldId: 'f-1',
  fieldName: 'TotalAmount',
  fieldValue: '99',
  confidence: 0.92,
  source: 'extraction',
  pageNumber: 2,
  validationStatus: 'Validated',
  locationMetadata: null,
};

describe('fieldIdentity (WP-CS004R-03)', () => {
  it('builds the legacy synthetic id unchanged', () => {
    expect(buildSyntheticFieldId(legacyField)).toBe('TotalAmount-2-field');
  });

  it('prefers real fieldId over synthetic id when both exist', () => {
    const fields = [reviewField, { ...reviewField, fieldId: 'TotalAmount-2-field' }];
    expect(findFieldById(fields, 'f-1')).toBe(reviewField);
  });

  it('falls back to synthetic id for legacy fields without fieldId', () => {
    const fields = [{ ...reviewField, fieldId: undefined }];
    expect(findFieldById(fields, 'TotalAmount-2-extraction')?.fieldName).toBe('TotalAmount');
  });

  it('returns undefined for unknown id', () => {
    expect(findFieldById([reviewField], 'nope')).toBeUndefined();
    expect(findFieldById([reviewField], null)).toBeUndefined();
  });

  it('maps a review field to selection state keyed by fieldId', () => {
    const state = toSelectedFieldState(reviewField);
    expect(state.fieldId).toBe('f-1');
    expect(state.pageNumber).toBe(2);
    expect(state.validationStatus).toBe('Validated');
  });

  it('keeps optional fields absent rather than null/undefined-leaky', () => {
    const state = toSelectedFieldState({ ...reviewField, source: undefined, pageNumber: null, locationMetadata: null });
    expect('source' in (state as Record<string, unknown>)).toBe(false);
    expect('locationMetadata' in (state as Record<string, unknown>)).toBe(false);
    expect(state.pageNumber).toBe(0); // null pageNumber -> 0 per legacy SelectedFieldState shape
  });
});

describe('scaleBoundsToNormalized (WP-CS004R-03)', () => {
  const bounds = { left: 72, top: 144, width: 180, height: 36 };
  const pageSize = { width: 612, height: 792 };

  it('scales points to normalized using page size', () => {
    const out = scaleBoundsToNormalized(bounds, 'points', pageSize);
    expect(out.left).toBeCloseTo(72 / 612);
    expect(out.top).toBeCloseTo(144 / 792);
  });

  it('passes through normalized without change', () => {
    expect(scaleBoundsToNormalized(bounds, 'normalized', pageSize)).toEqual(bounds);
  });

  it('scales percent (0..100) to normalized', () => {
    const out = scaleBoundsToNormalized({ left: 50, top: 25, width: 10, height: 5 }, 'percent');
    expect(out.left).toBeCloseTo(0.5);
    expect(out.top).toBeCloseTo(0.25);
  });

  it('falls back to raw bounds for points without page size (legacy-safe)', () => {
    expect(scaleBoundsToNormalized(bounds, 'points')).toEqual(bounds);
  });
});