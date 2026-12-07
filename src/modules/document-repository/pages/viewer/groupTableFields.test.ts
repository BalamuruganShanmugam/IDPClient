import { describe, expect, it } from 'vitest';
import { groupTableFields } from './groupTableFields';

const f = (fieldName: string) => ({ fieldName });

describe('groupTableFields', () => {
  it('groups numbered cells into one table with rows and columns', () => {
    const items = groupTableFields([f('Invoice'), f('Items.Desc'), f('Items.Amount'), f('Items.Desc (2)'), f('Items.Amount (2)')]);
    expect(items.map((i) => i.kind)).toEqual(['field', 'table']);
    const table = (items[1] as { kind: 'table'; table: { columns: string[]; rows: unknown[] } }).table;
    expect(table.columns).toEqual(['Desc', 'Amount']);
    expect(table.rows).toHaveLength(2);
  });

  it('leaves an ordinary nested field alone', () => {
    expect(groupTableFields([f('Vendor.Name'), f('Vendor.Address')]).every((i) => i.kind === 'field')).toBe(true);
  });

  it('keeps every row when the same cell name repeats without a number, as review does', () => {
    const items = groupTableFields([f('LineItems.Qty'), f('LineItems.Amount'), f('LineItems.Qty'), f('LineItems.Amount'), f('LineItems.Qty'), f('LineItems.Amount')]);
    const table = (items[0] as { kind: 'table'; table: { columns: string[]; rows: Array<{ row: number; cells: Record<string, { fieldName: string } | undefined> }> } }).table;
    expect(items).toHaveLength(1);
    expect(table.rows.map((r) => r.row)).toEqual([1, 2, 3]);
    expect(table.rows.every((r) => r.cells.Qty && r.cells.Amount)).toBe(true);
  });

  it('uses the rows review placed the fields on when the server sends them', () => {
    const p = (fieldName: string, schemaPath: string | null, rowIndex: number | null) => ({ fieldName, schemaPath, rowIndex });
    const items = groupTableFields([
      p('InvoiceNo', 'InvoiceNo', null),
      p('Qty', 'LineItems.Qty', 2), p('Qty', 'LineItems.Qty', 1),
      p('Amount', 'LineItems.Amount', 1),
      p('Unplaced', null, null),
    ]);
    expect(items.map((i) => i.kind)).toEqual(['field', 'table', 'field']);
    const table = (items[1] as { kind: 'table'; table: { name: string; columns: string[]; rows: Array<{ row: number; cells: Record<string, unknown> }> } }).table;
    expect(table.name).toBe('LineItems');
    expect(table.columns).toEqual(['Qty', 'Amount']);
    expect(table.rows.map((r) => r.row)).toEqual([1, 2]);
    expect(table.rows[1].cells.Amount).toBeUndefined();
  });

  it('reads names when no field is placed (no schema)', () => {
    const items = groupTableFields([{ fieldName: 'Items.Desc', schemaPath: null, rowIndex: null }, { fieldName: 'Items.Desc (2)', schemaPath: null, rowIndex: null }]);
    expect(items.map((i) => i.kind)).toEqual(['table']);
  });
});
