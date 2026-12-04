import { describe, expect, it } from 'vitest';
import type { SchemaFieldRecord } from '../../api/schemaArtifactApi';
import { schemaFromServer, schemaToServer } from '../../api/schemaContractTranslator';
import { defaultChildrenFor, fieldTypeOptions, normalizeField, validateSchemaFields, withDisplayOrder } from '../schemaFieldModel';
import { addField, fieldKey, getField, moveField, namePath, removeField, updateField } from '../schemaFieldTree';

// FR-7D.1: tables with columns and groups, following the ABBYY Vantage field model.
const leaf = (name: string, type = 'string', extra: Partial<SchemaFieldRecord> = {}): SchemaFieldRecord => ({ name, type, ...extra });
const table = (name: string, ...children: SchemaFieldRecord[]): SchemaFieldRecord => ({ name, type: 'table', children });
const group = (name: string, ...children: SchemaFieldRecord[]): SchemaFieldRecord => ({ name, type: 'object', children });

describe('schema field tree', () => {
  const fields = () => [leaf('InvoiceNumber'), table('LineItems', leaf('Description'), leaf('Amount', 'number'))];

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
  it('accepts tables with columns and groups that hold tables', () => {
    expect(validateSchemaFields([
      leaf('PoNumber'),
      table('LineItems', leaf('Description'), leaf('Amount', 'number')),
      group('Accounts', leaf('AccountNumber'), table('Transactions', leaf('Date', 'date'))),
    ])).toEqual([]);
  });

  it('reports the ABBYY structure rules with dotted paths', () => {
    expect(validateSchemaFields([table('LineItems')])).toContain('Table LineItems needs at least one column.');
    expect(validateSchemaFields([table('LineItems', table('Inner', leaf('X')))])).toContain('Column LineItems.Inner must be a simple field. Tables and groups cannot be table columns.');
    expect(validateSchemaFields([group('Holder')])).toContain('Group Holder needs at least one field.');
    expect(validateSchemaFields([table('LineItems', leaf('Amount'), leaf('amount'))])).toContain('LineItems has two fields named amount. Names must be unique within a table or group.');
    expect(validateSchemaFields([table('LineItems', leaf('bad name'))])[0]).toMatch(/^LineItems.bad name: Field names must start/);
  });

  it('lets a column reuse a top-level name', () => {
    expect(validateSchemaFields([leaf('Description'), table('LineItems', leaf('Description'))])).toEqual([]);
  });

  it('allows three levels, as ABBYY does,', () => {
    expect(validateSchemaFields([group('Accounts', table('Transactions', leaf('Date', 'date')))])).toEqual([]);
    expect(validateSchemaFields([group('A', group('B', group('C', leaf('D'))))])).toContain('A.B.C.D is nested too deeply. At most 3 levels are allowed.');
  });

  it('limits nesting depth', () => {
    let field = leaf('Deepest');
    for (let i = 0; i < 5; i += 1) field = group(`G${i}`, field);
    expect(validateSchemaFields([field]).some((e) => e.includes('nested too deeply'))).toBe(true);
  });

  it('only offers simple types for columns', () => {
    expect(fieldTypeOptions('column').map((o) => o.value)).toEqual(['string', 'number', 'date', 'boolean']);
    expect(fieldTypeOptions('top').map((o) => o.value)).toEqual(['string', 'number', 'date', 'boolean', 'table']);
    expect(fieldTypeOptions('top', 'object').find((o) => o.value === 'object')?.label).toBe('Group');
  });

  it('suggests starting columns by table name', () => {
    expect(defaultChildrenFor('table', 'LineItems').map((c) => c.name)).toEqual(['Description', 'Quantity', 'UnitPrice', 'Amount']);
    expect(defaultChildrenFor('table', 'Transactions').map((c) => c.name)).toEqual(['Date', 'Description', 'Amount', 'Balance']);
    expect(defaultChildrenFor('table', 'Charges').map((c) => c.name)).toEqual(['Column1']);
    expect(defaultChildrenFor('string', 'X')).toEqual([]);
  });

  it('normalizes nested fields: drops multiple items and children from simple fields', () => {
    const normalized = normalizeField({ ...table('LineItems', leaf('A', 'string', { multipleItems: true })), multipleItems: true });
    expect(normalized.multipleItems).toBeUndefined();
    expect(normalized.children![0].multipleItems).toBeUndefined();
    expect(normalizeField(leaf('Total', 'number', { children: [leaf('X')] })).children).toBeUndefined();
  });

  it('numbers display order by position at every level', () => {
    const ordered = withDisplayOrder([leaf('B', 'string', { displayOrder: 9 }), table('T', leaf('X'), leaf('Y'))]);
    expect(ordered.map((f) => f.displayOrder)).toEqual([1, 2]);
    expect(ordered[1].children!.map((f) => f.displayOrder)).toEqual([1, 2]);
  });
});

describe('schema contract translation', () => {
  it('translates columns in both directions', () => {
    const server = schemaToServer({ fields: [{ ...table('LineItems', leaf('Amount', 'number', { keywords: ['Line total'] })), keywords: ['Rows'] }] }) as { fields: Array<Record<string, unknown>> };
    expect(server.fields[0]).toMatchObject({ dataType: 'table', hints: ['Rows'], children: [{ name: 'Amount', dataType: 'number', hints: ['Line total'] }] });
    const client = schemaFromServer({ fields: [{ name: 'LineItems', dataType: 'table', children: [{ name: 'Amount', dataType: 'number', hints: ['Line total'], children: [] }] }] })!;
    const field = (client.fields as SchemaFieldRecord[])[0];
    expect(field).toMatchObject({ type: 'table', children: [{ name: 'Amount', type: 'number', keywords: ['Line total'] }] });
    expect(field.multipleItems).toBeUndefined();
    expect(field.children![0].children).toBeUndefined();
  });

  it('opens legacy currency, address and array fields as number, string and string without multiple items', () => {
    expect(normalizeField(leaf('Refs', 'array', { multipleItems: true }))).toMatchObject({ type: 'string' });
    expect(normalizeField(leaf('Refs', 'array', { multipleItems: true })).multipleItems).toBeUndefined();
    expect(normalizeField(leaf('Total', 'currency')).type).toBe('number');
    expect(normalizeField(leaf('Addr', 'address')).type).toBe('string');
    expect(normalizeField(leaf('Name', 'string', { multipleItems: true })).multipleItems).toBeUndefined();
  });

  it('does not send multipleItems to the server', () => {
    const server = schemaToServer({ fields: [leaf('A', 'string', { multipleItems: true })] }) as { fields: Array<Record<string, unknown>> };
    expect(server.fields[0].multipleItems).toBeUndefined();
  });
});
