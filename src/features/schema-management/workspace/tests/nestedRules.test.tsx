import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SchemaFieldRecord } from '../../api/schemaArtifactApi';
import { ValidationRulesPanel, validateValidationSettings, type ValidationContent } from '../components/ValidationPanel';
import { mappingFields, validationFields } from '../schemaFieldPaths';

// FR-7D.6: rules and mappings on nested schema fields, as in ABBYY Vantage.
const SCHEMA: SchemaFieldRecord[] = [
  { name: 'InvoiceNumber', type: 'string', required: true },
  { name: 'SubtotalAmount', displayName: 'Subtotal', type: 'number' },
  { name: 'LineItems', displayName: 'Line Items', type: 'table', children: [{ name: 'Description', type: 'string' }, { name: 'Amount', type: 'number' }] },
  { name: 'Payment', type: 'object', children: [{ name: 'Iban', displayName: 'IBAN', type: 'string' }] },
  { name: 'Accounts', type: 'object', children: [{ name: 'Balance', type: 'number' }] },
];

describe('schema field paths', () => {
  it('lists every field a rule can target, by path, with its parents in the label', () => {
    expect(validationFields(SCHEMA).map((f) => [f.name, f.displayName, Boolean(f.tableColumn)])).toEqual([
      ['InvoiceNumber', 'InvoiceNumber', false],
      ['SubtotalAmount', 'Subtotal', false],
      ['LineItems.Description', 'Line Items › Description', true],
      ['LineItems.Amount', 'Line Items › Amount', true],
      ['Payment.Iban', 'Payment › IBAN', false],
      ['Accounts.Balance', 'Accounts › Balance', false],
    ]);
  });

  it('lists what a mapping can name, in the server order', () => {
    expect(mappingFields(SCHEMA).map((f) => f.name)).toEqual(['InvoiceNumber', 'SubtotalAmount', 'LineItems', 'Payment', 'Payment.Iban', 'Accounts', 'Accounts.Balance']);
  });
});

function Harness() {
  const [content, setContent] = useState<ValidationContent>({ rules: [] });
  return (
    <>
      <ValidationRulesPanel content={content} schemaFields={validationFields(SCHEMA)} editable onChange={setContent} />
      <output data-testid="content">{JSON.stringify(content)}</output>
    </>
  );
}

describe('Validation rules panel with nested fields', () => {
  it('shows a row per column and group member, and sets a column total on a number column', () => {
    render(<Harness />);
    expect(screen.getByLabelText('Required for Line Items › Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Required for Payment › IBAN')).toBeInTheDocument();
    expect(screen.queryByLabelText('Column total for Line Items › Description')).toBeNull();
    const total = screen.getByLabelText('Column total for Line Items › Amount') as HTMLSelectElement;
    // Only number fields outside tables can be the total.
    expect(Array.from(total.options).map((o) => o.value)).toEqual(['', 'SubtotalAmount', 'Accounts.Balance']);
    fireEvent.change(total, { target: { value: 'SubtotalAmount' } });
    const saved = JSON.parse(screen.getByTestId('content').textContent ?? '{}') as { rules: Array<{ fieldName: string; totalField?: string }> };
    expect(saved.rules.find((r) => r.fieldName === 'LineItems.Amount')?.totalField).toBe('SubtotalAmount');
  });

  it('rejects a column total compared with a field that is not a single number', () => {
    const content = { rules: [{ fieldName: 'LineItems.Amount', required: true, validationType: 'None', totalField: 'Payment.Iban' }] };
    expect(validateValidationSettings(content, validationFields(SCHEMA)).summary)
      .toContain('LineItems.Amount: the column total must be compared with a number field outside tables.');
  });
});
