import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { buildFormModel, containersOf, errorSequence, formOrder, nextError, visibleColumns } from '../../services/reviewFormModel';
import type { ReviewSchemaNode, ReviewValidationIssue } from '../../types/review';

// ABBYY Vantage Manual Review data form on the S005R FR-7D.1 schema structure.
const leaf = (path: string, displayName: string, required = false, kind: ReviewSchemaNode['kind'] = 'field'): ReviewSchemaNode =>
  ({ path, name: path.split('.').pop()!, displayName, kind, required, multipleItems: kind === 'multiple', children: [] });

const STRUCTURE: ReviewSchemaNode[] = [
  leaf('InvoiceNumber', 'Invoice Number', true),
  leaf('PoNumbers', 'PO Numbers', false, 'multiple'),
  { ...leaf('LineItems', 'Line Items', false, 'table'), children: [leaf('LineItems.Description', 'Description', true), leaf('LineItems.Discount', 'Discount'), leaf('LineItems.Amount', 'Amount')] },
  { ...leaf('Payment', 'Payment', false, 'group'), children: [leaf('Payment.Iban', 'IBAN', true)] },
];

const card = (fieldId: string, fieldName: string, fieldValue: string | null, extra: Partial<ReviewFieldCard> = {}): ReviewFieldCard => ({
  fieldId, fieldName, fieldValue, confidencePct: 95, pageNumber: 1, validationStatusLabel: 'Auto Accepted', reviewStatus: 'AutoAccepted',
  isDirty: false, hasLocation: false, locationMetadata: null, ...extra,
});

const FIELDS: ReviewFieldCard[] = [
  card('f1', 'Invoice Number', 'INV-1', { schemaPath: 'InvoiceNumber', required: true }),
  card('f2', 'PoNumbers', 'PO-1', { schemaPath: 'PoNumbers', rowIndex: 1 }),
  card('f3', 'PoNumbers (2)', 'PO-2', { schemaPath: 'PoNumbers', rowIndex: 2 }),
  card('f4', 'Description', 'Pen', { schemaPath: 'LineItems.Description', rowIndex: 1, required: true }),
  card('f5', 'Amount', '3', { schemaPath: 'LineItems.Amount', rowIndex: 1 }),
  card('f6', 'Description (2)', 'Ink', { schemaPath: 'LineItems.Description', rowIndex: 2, required: true }),
  card('f7', 'Amount (2)', '7', { schemaPath: 'LineItems.Amount', rowIndex: 2, confidencePct: 40, reviewStatus: 'NeedsReview', validationStatusLabel: 'Needs Review' }),
  card('f8', 'Iban', '', { schemaPath: 'Payment.Iban', required: true }),
  card('f9', 'Notes', 'free text'),
];

const ISSUES: ReviewValidationIssue[] = [{ fieldName: 'Invoice Number', ruleId: 'r1', code: 'Pattern', severity: 'error', message: 'Invoice number must start with INV-2.' }];

describe('review form model', () => {
  const model = buildFormModel(STRUCTURE, FIELDS);

  it('builds tables, multiple-items lists and groups, and keeps unknown fields apart', () => {
    expect(model.nodes.map((n) => n.kind)).toEqual(['field', 'multiple', 'table', 'group']);
    const table = model.nodes[2];
    if (table.kind !== 'table') throw new Error('table expected');
    expect(table.rows.map((r) => [r.rowIndex, r.cells['LineItems.Amount'].fieldValue])).toEqual([[1, '3'], [2, '7']]);
    expect(model.unplaced.map((f) => f.fieldId)).toEqual(['f9']);
    expect(formOrder(model).map((f) => f.fieldId)).toEqual(['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9']);
  });

  it('orders errors like ABBYY: format errors first, then rule errors, wrapping around', () => {
    const sequence = errorSequence(formOrder(model), ISSUES);
    expect(sequence.map((f) => f.fieldId)).toEqual(['f7', 'f1']);
    expect(nextError(sequence, null)?.fieldId).toBe('f7');
    expect(nextError(sequence, 'f7')?.fieldId).toBe('f1');
    expect(nextError(sequence, 'f1')?.fieldId).toBe('f7');
  });

  it('hides empty columns unless every column is empty or full, or the column holds an error', () => {
    const table = model.nodes[2];
    if (table.kind !== 'table') throw new Error('table expected');
    const none = { alwaysShowAll: false, hidden: new Set<string>(), hasError: () => false };
    expect(visibleColumns(table.columns, table.rows, none).map((c) => c.name)).toEqual(['Description', 'Amount']);
    expect(visibleColumns(table.columns, table.rows, { ...none, alwaysShowAll: true }).map((c) => c.name)).toEqual(['Description', 'Discount', 'Amount']);
    expect(visibleColumns(table.columns, table.rows, { ...none, hidden: new Set(['LineItems.Amount']) }).map((c) => c.name)).toEqual(['Description']);
  });

  it('finds the containers of a field so selecting it opens them', () => {
    expect(containersOf(model, 'f7')).toEqual(['LineItems#table']);
    expect(containersOf(model, 'f8')).toEqual(['Payment']);
    expect(containersOf(model, 'f1')).toEqual([]);
  });
});

function Harness({ fields = FIELDS, issues = ISSUES }: { fields?: ReviewFieldCard[]; issues?: ReviewValidationIssue[] }) {
  const [state, setState] = useState(fields);
  const [selected, setSelected] = useState<string | null>(null);
  // Stands in for a click on the field's region in the document viewer.
  const fromViewer = <button type="button" onClick={() => setSelected('f7')}>Select row 2 amount on the image</button>;
  return (
    <>
      <ExtractionReviewPanel
        fields={state}
        structure={STRUCTURE}
        issues={issues}
        selectedFieldId={selected}
        editable
        saving={false}
        onSelect={(f) => setSelected(f.fieldId)}
        onChange={(f, v) => setState((s) => s.map((x) => (x.fieldId === f.fieldId ? { ...x, fieldValue: v, isDirty: true } : x)))}
      />
      <output data-testid="selected">{selected}</output>
      {fromViewer}
    </>
  );
}

describe('ExtractionReviewPanel data form', () => {
  it('shows a table as a grid with rows, hides its empty column and marks required columns', () => {
    render(<Harness />);
    const table = screen.getByRole('region', { name: 'Table Line Items' });
    // The table holds a low-confidence cell, so it starts open.
    const grid = within(table).getByRole('table', { name: 'Line Items rows' });
    expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['#', 'Description *', 'Amount']);
    expect((within(grid).getByLabelText('Line Items row 2 Amount value') as HTMLInputElement).value).toBe('7');
    expect(screen.queryByLabelText('Amount (2) value')).toBeNull();
  });

  it('collapses a table with nothing to check and opens it on click', () => {
    const clean = FIELDS.map((f) => (f.fieldId === 'f7' ? { ...f, confidencePct: 99, reviewStatus: 'AutoAccepted' as const } : f));
    render(<Harness fields={clean} />);
    const table = screen.getByRole('region', { name: 'Table Line Items' });
    expect(within(table).queryByRole('table')).toBeNull();
    fireEvent.click(within(table).getByRole('button', { name: /Line Items/ }));
    expect(within(table).getByRole('table')).toBeInTheDocument();
  });

  it('lets the operator show all columns or hide one from the column menu', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Columns of Line Items' }));
    fireEvent.click(screen.getByLabelText('Always show all columns'));
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toContain('Discount');
    fireEvent.click(screen.getByLabelText('Show column Amount'));
    expect(screen.queryByLabelText('Line Items row 1 Amount value')).toBeNull();
  });

  it('lists multiple-items values and marks a group with an error in red', () => {
    render(<Harness />);
    const pos = screen.getByRole('region', { name: 'Multiple items PO Numbers' });
    expect(within(pos).getByLabelText('PoNumbers (2) value')).toHaveValue('PO-2');
    const group = screen.getByRole('region', { name: 'Group Payment' });
    expect(within(group).getByRole('button', { name: /Payment/ })).toHaveClass('review-form__toggle--error');
    expect(within(group).getByText('This field is required.')).toBeInTheDocument();
  });

  it('marks required fields with an asterisk and shows rule errors on the field and in the list', () => {
    render(<Harness />);
    const invoice = screen.getByLabelText('Invoice Number value').closest('article')!;
    expect(within(invoice).getByLabelText('required')).toBeInTheDocument();
    expect(within(invoice).getByText('Invoice number must start with INV-2.')).toBeInTheDocument();
    const list = screen.getByRole('region', { name: 'Rule errors' });
    fireEvent.click(within(list).getByRole('button', { name: 'Invoice Number: Invoice number must start with INV-2.' }));
    expect(screen.getByTestId('selected')).toHaveTextContent('f1');
    expect(screen.getByLabelText('Invoice Number value')).toHaveFocus();
  });

  it('moves to the next error, format errors first, and focuses it', () => {
    render(<Harness />);
    expect(screen.getByText('2 fields to fix')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
    expect(screen.getByLabelText('Line Items row 2 Amount value')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
    expect(screen.getByLabelText('Invoice Number value')).toHaveFocus();
  });

  it('opens a collapsed table when one of its cells is selected on the document image', () => {
    const clean = FIELDS.map((f) => (f.fieldId === 'f7' ? { ...f, confidencePct: 99, reviewStatus: 'AutoAccepted' as const } : f));
    render(<Harness fields={clean} />);
    expect(screen.queryByLabelText('Line Items row 2 Amount value')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Select row 2 amount on the image' }));
    expect(screen.getByLabelText('Line Items row 2 Amount value')).toBeInTheDocument();
  });

  it('keeps a table with a rule error open', () => {
    const clean = FIELDS.map((f) => (f.fieldId === 'f7' ? { ...f, confidencePct: 99, reviewStatus: 'AutoAccepted' as const } : f));
    const issues: ReviewValidationIssue[] = [{ fieldName: 'Amount (2)', ruleId: 'r2', code: 'Range', severity: 'error', message: 'Amount too high.' }];
    render(<Harness fields={clean} issues={issues} />);
    fireEvent.click(screen.getByRole('button', { name: 'Amount (2): Amount too high.' }));
    expect(screen.getByLabelText('Line Items row 2 Amount value')).toHaveFocus();
    expect(screen.getByLabelText('Line Items row 2 Amount value')).toHaveAttribute('aria-invalid', 'true');
  });

  it('moves between table cells with the arrow keys and edits a cell', () => {
    render(<Harness />);
    const first = screen.getByLabelText('Line Items row 1 Amount value');
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(screen.getByLabelText('Line Items row 2 Amount value')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('Line Items row 2 Amount value'), { key: 'ArrowUp' });
    expect(first).toHaveFocus();
    fireEvent.change(first, { target: { value: '4' } });
    expect(screen.getByLabelText('Line Items row 1 Amount value')).toHaveValue('4');
  });

  it('falls back to the flat list, with row context, while searching or filtering', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Search extracted fields'), { target: { value: 'amount' } });
    expect(screen.getByLabelText('Amount (2) value')).toBeInTheDocument();
    expect(screen.getAllByText('LineItems row 2').length).toBeGreaterThan(0);
    expect(screen.queryByRole('region', { name: 'Table Line Items' })).toBeNull();
  });
});
