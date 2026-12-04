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
});
