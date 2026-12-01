import { describe, expect, it } from 'vitest';
import { buildDocumentTypeOptions } from './documentTypeOptions';

describe('buildDocumentTypeOptions (WP-S005R-02)', () => {
  it('starts with All and lists each type found in the data once, sorted', () => {
    expect(buildDocumentTypeOptions([{ documentType: 'Receipt' }, { documentType: 'Invoice' }, { documentType: 'Receipt' }], 'All'))
      .toEqual(['All', 'Invoice', 'Receipt']);
  });

  it('includes custom and tenant-specific types without any code change', () => {
    expect(buildDocumentTypeOptions([{ documentType: 'Shipping Manifest' }, { documentType: 'Invoice' }], 'All'))
      .toContain('Shipping Manifest');
  });

  it('does not offer the missing-value placeholder as a filter choice', () => {
    expect(buildDocumentTypeOptions([{ documentType: '—' }, { documentType: '' }, { documentType: 'Invoice' }], 'All'))
      .toEqual(['All', 'Invoice']);
  });

  it('keeps the selected type available even when no loaded row has it', () => {
    expect(buildDocumentTypeOptions([{ documentType: 'Invoice' }], 'Passport')).toEqual(['All', 'Invoice', 'Passport']);
  });

  it('returns only All for empty data and no hard-coded types', () => {
    expect(buildDocumentTypeOptions([], 'All')).toEqual(['All']);
  });
});
