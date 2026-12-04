import { describe, expect, it } from 'vitest';
import { tableOutlines, type AnnotatableField } from '../../services/AnnotationMappingService';

const cell = (id: string, row: number, x: number, y: number, page = 1): AnnotatableField => ({
  fieldId: id, fieldName: id, schemaPath: 'LineItems.Amount', rowIndex: row,
  locationMetadata: { pageNumber: page, x, y, width: 10, height: 5 },
});

describe('tableOutlines', () => {
  it('gives one box per table and page plus a band per row', () => {
    const out = tableOutlines([cell('a', 1, 0, 0), cell('b', 1, 20, 0), cell('c', 2, 0, 10), cell('d', 3, 0, 5, 2)]);
    const table = out.filter((o) => o.rowIndex === null);
    expect(table).toHaveLength(2);
    expect(table[0].loc).toEqual({ pageNumber: 1, x: 0, y: 0, width: 30, height: 15 });
    expect(out.filter((o) => o.rowIndex !== null && o.pageNumber === 1).map((o) => o.rowIndex)).toEqual([1, 2]);
  });

  it('ignores plain fields and cells without a location', () => {
    expect(tableOutlines([{ fieldId: 'x', fieldName: 'x', locationMetadata: null, schemaPath: 'A.B', rowIndex: 1 }, { fieldId: 'y', fieldName: 'y', locationMetadata: { pageNumber: 1, x: 0, y: 0, width: 1, height: 1 } }])).toEqual([]);
  });
});
