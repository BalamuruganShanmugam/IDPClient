import { describe, expect, it } from 'vitest';
import type { SchemaFieldRecord } from '../../api/schemaArtifactApi';
import { schemaFromServer, schemaToServer } from '../../api/schemaContractTranslator';
import { canAllowMultipleItems, defaultChildrenFor, fieldTypeOptions, normalizeField, validateSchemaFields, withDisplayOrder } from '../schemaFieldModel';
import { addField, fieldKey, getField, moveField, namePath, removeField, updateField } from '../schemaFieldTree';

// FR-7D.1: tables with columns, groups and "Allow multiple items", following the ABBYY Vantage field model.
const leaf = (name: string, type = 'string', extra: Partial<SchemaFieldRecord> = {}): SchemaFieldRecord => ({ name, type, ...extra });
const table = (name: string, ...children: SchemaFieldRecord[]): SchemaFieldRecord => ({ name, type: 'table', children });
const group = (name: string, multipleItems: boolean, ...children: SchemaFieldRecord[]): SchemaFieldRecord => ({ name, type: 'object', multipleItems, children });

describe('schema field tree', () => {
  const fields = () => [leaf('InvoiceNumber'), table('LineItems', leaf('Description'), leaf('Amount', 'currency'))];

  it('reads, updates, adds, removes and moves at any level without touching other branches', () => {
    const start = fields();
    expect(getField(start, [1, 1])?.name).toBe('Amount');
    expect(namePath(start, [1, 1])).toBe('LineItems.Amount');

    const updated = updateField(start, [1, 0], (f) => ({ ...f, required: true }));
    expect(getField(updated, [1, 0])?.required).toBe(true);
    expect(updated[0]).toBe(start[0]);
    expect(start[1].children![0].required).toBeUndefined();

    const added = addField(start, [1], leaf('Quantity', 'number'));
    expect(added[1].children!.map((c) => c.name)).toEqual(['Description', 'Amount', 'Quantity']);
    expect(addField(start, null, leaf('Notes')).map((f) => f.name)).toEqual(['InvoiceNumber', 'LineItems', 'Notes']);

    expect(removeField(start, [1, 0])[1].children!.map((c) => c.name)).toEqual(['Amount']);
    expect(moveField(start, [1, 1], -1)[1].children!.map((c) => c.name)).toEqual(['Amount', 'Description']);
    expect(moveField(start, [1, 0], -1)).toBe(start);
  });

  it('keeps a row key with its field through edits and moves', () => {
    const start = fields();
    const key = fieldKey(start[1].children![1]);
    const moved = moveField(updateField(start, [1, 1], (f) => ({ ...f, required: true })), [1, 1], -1);
    expect(fieldKey(moved[1].children![0])).toBe(key);
    expect(fieldKey(moved[1])).toBe(fieldKey(start[1]));
  });
});

describe('schema field rules', () => {
  it('accepts tables with columns and repeating groups that hold tables', () => {
    expect(validateSchemaFields([
      leaf('PoNumbers', 'string', { multipleItems: true }),
      table('LineItems', leaf('Description'), leaf('Amount', 'currency')),
      group('Accounts', true, leaf('AccountNumber'), table('Transactions', leaf('Date', 'date'))),
    ])).toEqual([]);
  });

  it('reports the ABBYY structure rules with dotted paths', () => {
    expect(validateSchemaFields([table('LineItems')])).toContain('Table LineItems needs at least one column.');
    expect(validateSchemaFields([{ ...table('LineItems', leaf('A')), multipleItems: true }])).toContain('Table LineItems cannot allow multiple items. Its rows already repeat.');
    expect(validateSchemaFields([table('LineItems', leaf('A', 'string', { multipleItems: true }))])).toContain('Column LineItems.A cannot allow multiple items.');
    expect(validateSchemaFields([table('LineItems', table('Inner', leaf('X')))])).toContain('Column LineItems.Inner must be a simple field. Tables and groups cannot be table columns.');
    expect(validateSchemaFields([group('Holder', false)])).toContain('Group Holder needs at least one field.');
    expect(validateSchemaFields([table('LineItems', leaf('Amount'), leaf('amount'))])).toContain('LineItems has two fields named amount. Names must be unique within a table or group.');
    expect(validateSchemaFields([table('LineItems', leaf('bad name'))])[0]).toMatch(/^LineItems.bad name: Field names must start/);
  });

  it('lets a column reuse a top-level name', () => {
    expect(validateSchemaFields([leaf('Description'), table('LineItems', leaf('Description'))])).toEqual([]);
  });

  it('allows three levels, as ABBYY does, and limits what a nested repeating group holds', () => {
    expect(validateSchemaFields([group('Accounts', true, table('Transactions', leaf('Date', 'date')))])).toEqual([]);
    expect(validateSchemaFields([group('A', false, group('B', false, group('C', false, leaf('D'))))])).toContain('A.B.C.D is nested too deeply. At most 3 levels are allowed.');
    expect(validateSchemaFields([group('Family', false, group('Children', true, leaf('Name'), leaf('Nicknames', 'string', { multipleItems: true })))]))
      .toContain('Family.Children.Nicknames: a repeating group inside another group cannot hold tables, repeating groups or multiple-items fields.');
  });

  it('limits nesting depth', () => {
    let field = leaf('Deepest');
    for (let i = 0; i < 5; i += 1) field = group(`G${i}`, false, field);
    expect(validateSchemaFields([field]).some((e) => e.includes('nested too deeply'))).toBe(true);
  });

  it('only offers simple types for columns, and Allow multiple items only where ABBYY allows it', () => {
    expect(fieldTypeOptions('column').map((o) => o.value)).toEqual(['string', 'number', 'currency', 'date', 'boolean', 'address']);
    expect(fieldTypeOptions('top').map((o) => o.value)).toEqual(['string', 'number', 'currency', 'date', 'boolean', 'address', 'table', 'object']);
    expect(fieldTypeOptions('top', 'array').map((o) => o.label)).toContain('Array (legacy)');
    expect(fieldTypeOptions('top').find((o) => o.value === 'object')?.label).toBe('Group');
    expect(canAllowMultipleItems('string', 'top')).toBe(true);
    expect(canAllowMultipleItems('object', 'group')).toBe(true);
    expect(canAllowMultipleItems('table', 'top')).toBe(false);
    expect(canAllowMultipleItems('string', 'column')).toBe(false);
  });

  it('suggests starting columns by table name', () => {
    expect(defaultChildrenFor('table', 'LineItems').map((c) => c.name)).toEqual(['Description', 'Quantity', 'UnitPrice', 'Amount']);
    expect(defaultChildrenFor('table', 'Transactions').map((c) => c.name)).toEqual(['Date', 'Description', 'Amount', 'Balance']);
    expect(defaultChildrenFor('table', 'Charges').map((c) => c.name)).toEqual(['Column1']);
    expect(defaultChildrenFor('string', 'X')).toEqual([]);
  });

  it('normalizes nested fields: clears multiple items on tables and columns, drops children from simple fields', () => {
    const normalized = normalizeField({ ...table('LineItems', leaf('A', 'string', { multipleItems: true })), multipleItems: true });
    expect(normalized.multipleItems).toBe(false);
    expect(normalized.children![0].multipleItems).toBe(false);
    expect(normalizeField(leaf('Total', 'currency', { children: [leaf('X')] })).children).toBeUndefined();
  });

  it('numbers display order by position at every level', () => {
    const ordered = withDisplayOrder([leaf('B', 'string', { displayOrder: 9 }), table('T', leaf('X'), leaf('Y'))]);
    expect(ordered.map((f) => f.displayOrder)).toEqual([1, 2]);
    expect(ordered[1].children!.map((f) => f.displayOrder)).toEqual([1, 2]);
  });
});

describe('schema contract translation', () => {
  it('translates columns in both directions', () => {
    const server = schemaToServer({ fields: [{ ...table('LineItems', leaf('Amount', 'currency', { hint: 'Line total' })), hint: 'Rows' }] }) as { fields: Array<Record<string, unknown>> };
    expect(server.fields[0]).toMatchObject({ dataType: 'table', hints: ['Rows'], children: [{ name: 'Amount', dataType: 'currency', hints: ['Line total'] }] });
    const client = schemaFromServer({ fields: [{ name: 'LineItems', dataType: 'table', multipleItems: false, children: [{ name: 'Amount', dataType: 'currency', hints: ['Line total'], multipleItems: false, children: [] }] }] })!;
    const field = (client.fields as SchemaFieldRecord[])[0];
    expect(field).toMatchObject({ type: 'table', children: [{ name: 'Amount', type: 'currency', hint: 'Line total' }] });
    expect(field.multipleItems).toBeUndefined();
    expect(field.children![0].children).toBeUndefined();
  });
});
