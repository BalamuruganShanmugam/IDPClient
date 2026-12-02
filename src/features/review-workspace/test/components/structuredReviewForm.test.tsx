import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { buildFormModel, containersOf, errorSequence, formOrder, isNodeShown, issuesFor, nextError, reviewableFields, rowLabel } from '../../services/reviewFormModel';
import type { ReviewSchemaNode, ReviewValidationIssue } from '../../types/review';

// Review pane on the S005R FR-7D.1 schema (IDP-1004): schema fields only, table cells as flat cards labelled with their row,
// fields that were not extracted hidden unless required.
const leaf = (path: string, displayName: string, required = false, kind: ReviewSchemaNode['kind'] = 'field'): ReviewSchemaNode =>
  ({ path, name: path.split('.').pop()!, displayName, kind, required, multipleItems: kind === 'multiple', children: [] });

const STRUCTURE: ReviewSchemaNode[] = [
  leaf('InvoiceNumber', 'Invoice Number', true),
  leaf('DueDate', 'Due Date', true),
  leaf('PaymentTerms', 'Payment Terms'),
  leaf('PoNumbers', 'PO Numbers', false, 'multiple'),
  { ...leaf('LineItems', 'Line Items', false, 'table'), children: [leaf('LineItems.Description', 'Description', true), leaf('LineItems.Discount', 'Discount'), leaf('LineItems.Amount', 'Amount')] },
  { ...leaf('Payment', 'Payment', false, 'group'), children: [leaf('Payment.Iban', 'IBAN', true)] },
  { ...leaf('Shipping', 'Shipping', false, 'group'), children: [leaf('Shipping.Carrier', 'Carrier')] },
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
  card('f9', 'VendorFax', '555-0100'),
];

const ISSUES: ReviewValidationIssue[] = [{ fieldName: 'Invoice Number', ruleId: 'r1', code: 'Pattern', severity: 'error', message: 'Invoice number must start with INV-2.' }];

describe('review form model', () => {
  const model = buildFormModel(STRUCTURE, FIELDS);

  it('keeps only schema fields, in schema order', () => {
    expect(reviewableFields(FIELDS, STRUCTURE).map((f) => f.fieldId)).not.toContain('f9');
    expect(reviewableFields(FIELDS, []).map((f) => f.fieldId)).toContain('f9');
    expect(formOrder(model).map((f) => f.fieldId)).toEqual(['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8']);
  });

  it('shows a field that was not extracted only when it is required, and hides empty sections', () => {
    const shown = model.nodes.map((n) => [n.node.path, isNodeShown(n)]);
    expect(shown).toEqual([['InvoiceNumber', true], ['DueDate', true], ['PaymentTerms', false], ['PoNumbers', true], ['LineItems', true], ['Payment', true], ['Shipping', false]]);
  });

  it('labels a table cell with its table and row', () => {
    expect(rowLabel('Line Items', 'Row', 2, 'Amount')).toBe('Line Items · Row 2 · Amount');
  });

  it('orders errors format first, then rule errors, wrapping around', () => {
    const sequence = errorSequence(formOrder(model), ISSUES);
    expect(sequence.map((f) => f.fieldId)).toEqual(['f7', 'f1']);
    expect(nextError(sequence, 'f1')?.fieldId).toBe('f7');
  });

  it('opens the group that holds a selected field', () => {
    expect(containersOf(model, 'f8')).toEqual(['Payment']);
    expect(containersOf(model, 'f7')).toEqual([]);
  });
});

function Harness({ fields = FIELDS, issues = ISSUES }: { fields?: ReviewFieldCard[]; issues?: ReviewValidationIssue[] }) {
  const [state, setState] = useState(fields);
  const [selected, setSelected] = useState<string | null>(null);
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
    </>
  );
}

describe('ExtractionReviewPanel review pane', () => {
  it('shows table cells as flat cards that name their table and row, with no grid', () => {
    render(<Harness />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: /Columns/ })).toBeNull();
    const cell = screen.getByLabelText('Amount (2) value').closest('article')!;
    expect(within(cell).getByText('Line Items · Row 2 · Amount')).toBeInTheDocument();
    expect(screen.getByText('Line Items · Row 1 · Description')).toBeInTheDocument();
  });

  it('edits a table cell in place', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Amount value'), { target: { value: '4' } });
    expect(screen.getByLabelText('Amount value')).toHaveValue('4');
  });

  it('hides fields that were not extracted unless required', () => {
    render(<Harness />);
    expect(screen.queryByText(/Payment Terms/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Group Shipping' })).toBeNull();
    const due = screen.getByRole('article', { name: 'Due Date not extracted' });
    expect(within(due).getByText('Not extracted. This field is required.')).toBeInTheDocument();
  });

  it('does not show fields that are not in the schema', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('VendorFax value')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Other fields' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Search extracted fields'), { target: { value: 'fax' } });
    expect(screen.queryByLabelText('VendorFax value')).toBeNull();
  });

  it('keeps multiple-items lists, groups with error marking and required asterisks', () => {
    render(<Harness />);
    expect(within(screen.getByRole('region', { name: 'Multiple items PO Numbers' })).getByLabelText('PoNumbers (2) value')).toHaveValue('PO-2');
    expect(within(screen.getByRole('region', { name: 'Group Payment' })).getByRole('button', { name: /Payment/ })).toHaveClass('review-form__toggle--error');
    expect(within(screen.getByLabelText('Invoice Number value').closest('article')!).getByLabelText('required')).toBeInTheDocument();
  });

  it('lists rule errors and moves to the next error, focusing it', () => {
    render(<Harness />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Rule errors' })).getByRole('button', { name: 'Invoice Number: Invoice number must start with INV-2.' }));
    expect(screen.getByLabelText('Invoice Number value')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
    expect(screen.getByLabelText('Amount (2) value')).toHaveFocus();
  });

  it('names the table and row in the flat list while searching', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Search extracted fields'), { target: { value: 'amount' } });
    expect(screen.getByText('LineItems · Row 2')).toBeInTheDocument();
  });
});

describe('rule errors on table cells (FR-7D.6)', () => {
  it('marks only the row the server names, even when rows share a name', () => {
    const rows = [
      card('a1', 'Amount', '3', { schemaPath: 'LineItems.Amount', rowIndex: 1 }),
      card('a2', 'Amount', 'x', { schemaPath: 'LineItems.Amount', rowIndex: 2 }),
    ];
    const issue: ReviewValidationIssue = { fieldName: 'Amount', ruleId: 'r', code: 'number', severity: 'error', message: 'LineItems.Amount (row 2) must be a number.', schemaPath: 'LineItems.Amount', rowIndex: 2 };
    expect(issuesFor(rows[0], [issue])).toEqual([]);
    expect(issuesFor(rows[1], [issue])).toEqual([issue]);
  });
});

describe('document label (REQ-3)', () => {
  it('shows the document label when schema matching renamed the field', () => {
    const fields = [card('d1', 'InvoiceNumber', 'INV-1', { schemaPath: 'InvoiceNumber', required: true, sourceLabel: 'Inv #' })];
    render(<ExtractionReviewPanel fields={fields} structure={STRUCTURE} issues={[]} selectedFieldId={null} editable saving={false} onSelect={() => undefined} onChange={() => undefined} />);
    expect(screen.getByText('Document label: Inv #')).toHaveAttribute('title', 'On the document this field is labelled "Inv #".');
  });
});
