import { describe, expect, it } from 'vitest';
import { buildUniqueFieldIds } from './documentWorkspaceHelpers';

const f = (fieldName: string, pageNumber = 1, source = 'extraction') => ({ fieldName, pageNumber, source });

describe('buildUniqueFieldIds', () => {
  it('keeps the legacy key for single-value fields', () => {
    expect(buildUniqueFieldIds([f('InvoiceNumber'), f('Date'), f('Supplier')])).toEqual(['InvoiceNumber-1-extraction', 'Date-1-extraction', 'Supplier-1-extraction']);
  });
  it('makes repeated line-item fields unique, deterministically', () => {
    const fields = [f('Description'), f('Qty'), f('Amount'), f('Description'), f('Qty'), f('Amount'), f('Amount')];
    const ids = buildUniqueFieldIds(fields);
    expect(new Set(ids).size).toBe(fields.length);
    expect(ids[2]).toBe('Amount-1-extraction');
    expect(ids[5]).toBe('Amount-1-extraction-2');
    expect(buildUniqueFieldIds(fields)).toEqual(ids);
  });
  it('treats the same name on different pages as different fields', () => {
    expect(buildUniqueFieldIds([f('Amount', 1), f('Amount', 2)])).toEqual(['Amount-1-extraction', 'Amount-2-extraction']);
  });
});
