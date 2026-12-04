import { describe, expect, it } from 'vitest';
import {
  applyFieldMapping, fieldRulesFor, flattenPayload, outputPath, payloadTree, readFieldMappings, renderPayload,
  samplePayloadFromTree, setFieldRule, validateFieldRules, validateStoredFieldMappings, workbookSheets, type JsonObject,
} from './payloadMapping';

const SCHEMA = [
  { name: 'invoiceNumber', displayName: 'Invoice Number', type: 'string' },
  { name: 'totalAmount', type: 'number' },
  { name: 'vendorName', type: 'string' },
  { name: 'LineItems', type: 'table', children: [{ name: 'description', type: 'string' }, { name: 'amount', type: 'number' }] },
  { name: 'Payment', type: 'object', children: [{ name: 'dueDate', type: 'date' }] },
];
const TREE = payloadTree(SCHEMA);
const PAYLOAD: JsonObject = {
  invoiceNumber: 'INV-1', totalAmount: '1250', vendorName: 'Contoso',
  LineItems: [{ description: 'Pen', amount: '3' }, { description: 'Ink', amount: '7.456' }],
  Payment: { dueDate: '2026-01-15' },
};

describe('payloadTree', () => {
  it('lists values, groups and tables with dotted paths; table columns are one level down', () => {
    expect(TREE.map((n) => [n.path, n.kind])).toEqual([['invoiceNumber', 'value'], ['totalAmount', 'value'], ['vendorName', 'value'], ['LineItems', 'table'], ['Payment', 'group']]);
    expect(TREE[3].children.map((c) => c.path)).toEqual(['LineItems.description', 'LineItems.amount']);
    expect(TREE[4].children.map((c) => c.path)).toEqual(['Payment.dueDate']);
  });
});

describe('stored rules', () => {
  it('keeps one rule set per schema and drops empty rules', () => {
    let cfg: Record<string, string> = {};
    cfg = { fieldMappings: setFieldRule(cfg, 'Invoice', 'invoiceNumber', { name: 'InvoiceNo' }) };
    cfg = { fieldMappings: setFieldRule(cfg, 'Invoice', 'vendorName', { exclude: true }) };
    cfg = { fieldMappings: setFieldRule(cfg, 'Receipt', 'total', { name: 'grandTotal' }) };
    expect(fieldRulesFor(cfg, 'invoice')).toEqual({ invoiceNumber: { name: 'InvoiceNo' }, vendorName: { exclude: true } });
    cfg = { fieldMappings: setFieldRule(cfg, 'Invoice', 'vendorName', { exclude: false }) };
    cfg = { fieldMappings: setFieldRule(cfg, 'Invoice', 'invoiceNumber', { name: '' }) };
    expect(Object.keys(readFieldMappings(cfg))).toEqual(['Receipt']);
  });
});

describe('applyFieldMapping (same rules as the server)', () => {
  it('sends the payload unchanged without rules', () => {
    expect(applyFieldMapping(PAYLOAD, {})).toEqual(PAYLOAD);
  });

  it('renames and drops fields inside tables and groups too; values go as reviewed', () => {
    const out = applyFieldMapping(PAYLOAD, {
      invoiceNumber: { name: 'InvoiceNo' },
      vendorName: { exclude: true },
      totalAmount: { format: 'number:2' }, // from an older mapping: ignored
      LineItems: { name: 'Lines' },
      'LineItems.amount': { name: 'Amt' },
      'LineItems.description': { exclude: true },
    });
    expect(out).toEqual({ InvoiceNo: 'INV-1', totalAmount: '1250', Lines: [{ Amt: '3' }, { Amt: '7.456' }], Payment: { dueDate: '2026-01-15' } });
  });

  it('drops a whole table or group', () => {
    expect(Object.keys(applyFieldMapping(PAYLOAD, { LineItems: { exclude: true }, Payment: { exclude: true } }))).toEqual(['invoiceNumber', 'totalAmount', 'vendorName']);
  });
});

describe('rendering per file type', () => {
  it('JSON keeps nesting; XML uses Row elements; CSV and Excel flatten to indexed paths', () => {
    expect(JSON.parse(renderPayload('JSON', PAYLOAD))).toEqual(PAYLOAD);
    const xml = renderPayload('XML', PAYLOAD);
    expect(xml).toContain('<LineItems>\n    <Row>\n      <description>Pen</description>');
    expect(flattenPayload(PAYLOAD).map(([k]) => k)).toContain('LineItems[2].amount');
    expect(renderPayload('CSV', { a: '=1', b: 'x' })).toBe('"a","b"\n"\'=1","x"');
    const excel = renderPayload('Excel', PAYLOAD);
    expect(excel).toContain('Sheet 1: "Document"');
    expect(excel).toContain('| Payment.dueDate | 2026-01-15 |');
    expect(excel).toContain('Sheet 2: "LineItems"');
    expect(workbookSheets(PAYLOAD)[1].rows).toEqual([['description', 'amount'], ['Pen', '3'], ['Ink', '7.456']]);
  });

  it('shows where a field lands in each file type', () => {
    const segs = [{ name: 'LineItems', table: true }, { name: 'amount', table: false }];
    expect(outputPath(segs, 'JSON')).toBe('LineItems[].amount');
    expect(outputPath(segs, 'XML')).toBe('LineItems/Row/amount');
    expect(outputPath(segs, 'CSV')).toBe('LineItems[1].amount');
  });
});

describe('validation', () => {
  it('checks names for the file type, duplicates among included siblings, and that something is sent', () => {
    expect(validateFieldRules('Invoice', TREE, {}, 'JSON')).toBeNull();
    expect(validateFieldRules('Invoice', TREE, { invoiceNumber: { name: 'Invoice No' } }, 'XML')).toMatch(/^Invoice: Invoice Number: XML element names/);
    expect(validateFieldRules('Invoice', TREE, { invoiceNumber: { name: 'Invoice No' } }, 'JSON')).toBeNull();
    expect(validateFieldRules('Invoice', TREE, { invoiceNumber: { name: 'a.b' } }, 'CSV')).toMatch(/Column headers cannot contain/);
    expect(validateFieldRules('Invoice', TREE, { invoiceNumber: { name: 'vendorName' } }, 'JSON')).toMatch(/"vendorName" is used twice/);
    expect(validateFieldRules('Invoice', TREE, { invoiceNumber: { name: 'vendorName' }, vendorName: { exclude: true } }, 'JSON')).toBeNull();
    expect(validateFieldRules('Invoice', TREE, { 'LineItems.amount': { name: 'description' } }, 'JSON')).toMatch(/used twice/);
    const all = Object.fromEntries(TREE.map((n) => [n.path, { exclude: true }]));
    expect(validateFieldRules('Invoice', TREE, all, 'JSON')).toBe('Invoice: include at least one field.');
  });

  it('checks stored rules of every schema without the schema trees', () => {
    const cfg = { fieldMappings: JSON.stringify({ Invoice: { a: { name: 'X' }, b: { name: 'x' } } }) };
    expect(validateStoredFieldMappings(cfg, 'JSON')).toMatch(/used twice/);
    expect(validateStoredFieldMappings({ fieldMappings: JSON.stringify({ Invoice: { a: { name: '1bad' } } }) }, 'XML')).toMatch(/XML element names/);
  });
});

describe('sample payload', () => {
  it('fills the schema shape from matching document values, with sample text elsewhere and one table row', () => {
    const sample = samplePayloadFromTree(TREE, { 'Invoice Number': 'REAL-1' });
    expect(sample.invoiceNumber).toBe('REAL-1');
    expect(sample.vendorName).toBe('Sample vendorName');
    expect(sample.LineItems).toEqual([{ description: 'Sample description', amount: 'Sample amount' }]);
    expect(sample.Payment).toEqual({ dueDate: 'Sample dueDate' });
  });
});
