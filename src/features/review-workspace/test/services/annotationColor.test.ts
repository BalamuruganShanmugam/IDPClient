import { describe, expect, it } from 'vitest';
import { getFieldAccentColor, getFieldAnnotationColor } from '../../services/AnnotationMappingService';

describe('getFieldAnnotationColor', () => {
  it('draws Needs Review red and Corrected blue', () => {
    expect(getFieldAnnotationColor({ fieldId: 'a', reviewStatus: 'NeedsReview' })).toBe('#d92d20');
    expect(getFieldAnnotationColor({ fieldId: 'a', reviewStatus: 'Corrected' })).toBe('#1570ef');
  });
  it('keeps the per-field accent for every other state, including no status', () => {
    expect(getFieldAnnotationColor({ fieldId: 'a' })).toBe(getFieldAccentColor('a'));
    expect(getFieldAnnotationColor({ fieldId: 'a', reviewStatus: 'Validated' })).toBe(getFieldAccentColor('a'));
    expect(getFieldAnnotationColor({ fieldId: 'a', reviewStatus: 'AutoAccepted' })).toBe(getFieldAccentColor('a'));
  });
});
