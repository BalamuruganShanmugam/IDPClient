import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { buildFormModel, containersOf, errorSequence, formOrder, isNodeShown, issuesFor, nextError, reviewableFields, rowLabel } from '../../services/reviewFormModel';
import type { ReviewSchemaNode, ReviewValidationIssue } from '../../types/review';

// Review pane on the S005R FR-7D.1 schema (IDP-1004): schema fields only, tables as one grid,
// fields that were not extracted hidden unless required.
const leaf = (path: string, displayName: string, required = false, kind: ReviewSchemaNode['kind'] = 'field'): ReviewSchemaNode =>
  ({ path, name: path.split('.').pop()!, displayName, kind, required, children: [] });

const STRUCTURE: ReviewSchemaNode[] = [
  leaf('InvoiceNumber', 'Invoice Number', true),
  leaf('DueDate', 'Due Date', true),
  leaf('PaymentTerms', 'Payment Terms'),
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
    expect(formOrder(model).map((f) => f.fieldId)).toEqual(['f1', 'f4', 'f5', 'f6', 'f7', 'f8']);
  });

  it('shows a field that was not extracted only when it is required, and hides empty sections', () => {
    const shown = model.nodes.map((n) => [n.node.path, isNodeShown(n)]);
    expect(shown).toEqual([['InvoiceNumber', true], ['DueDate', true], ['PaymentTerms', false], ['LineItems', true], ['Payment', true], ['Shipping', false]]);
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

function Harness({ fields = FIELDS, issues = ISSUES, onValidate, onAddRow, onDeleteRow }: { fields?: ReviewFieldCard[]; issues?: ReviewValidationIssue[]; onValidate?: (f: ReviewFieldCard) => void; onAddRow?: (t: string) => void; onDeleteRow?: (t: string, r: number, p: number) => void }) {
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
        onValidate={onValidate}
        onAddRow={onAddRow}
        onDeleteRow={onDeleteRow}
        onSelect={(f) => setSelected(f.fieldId)}
        onChange={(f, v) => setState((s) => s.map((x) => (x.fieldId === f.fieldId ? { ...x, fieldValue: v, isDirty: true } : x)))}
      />
      <output data-testid="selected">{selected}</output>
    </>
  );
}

describe('ExtractionReviewPanel review pane', () => {
  it('treats empty cells the server created for an optional column as not matched', () => {
    const withEmptyDiscount = [...FIELDS,
      card('d1', 'LineItems.Discount', '', { schemaPath: 'LineItems.Discount', rowIndex: 1 }),
      card('d2', 'LineItems.Discount', null, { schemaPath: 'LineItems.Discount', rowIndex: 2 })];
    const table = buildFormModel(STRUCTURE, withEmptyDiscount).nodes.find((n) => n.kind === 'table');
    expect(table?.kind === 'table' && table.columns.map((c) => c.path)).toEqual(['LineItems.Description', 'LineItems.Amount']);
    // Once the reviewer types into it, it shows.
    const edited = withEmptyDiscount.map((f) => (f.fieldId === 'd1' ? { ...f, fieldValue: '5%', isDirty: true } : f));
    const shown = buildFormModel(STRUCTURE, edited).nodes.find((n) => n.kind === 'table');
    expect(shown?.kind === 'table' && shown.columns.map((c) => c.path)).toContain('LineItems.Discount');
  });

  it('leaves out a table column no field was matched to unless it is required', () => {
    render(<Harness />);
    const table = screen.getByRole('table');
    // Discount: optional, nothing extracted in any row. Description: required, kept. Amount: has values.
    expect(within(table).queryByRole('columnheader', { name: /Discount/ })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: /Description/ })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: /Amount/ })).toBeInTheDocument();
    const lineItems = buildFormModel(STRUCTURE, FIELDS).nodes.find((n) => n.kind === 'table');
    expect(lineItems?.kind === 'table' && lineItems.columns.map((c) => c.path)).toEqual(['LineItems.Description', 'LineItems.Amount']);
  });

  it('shows a table as one grid that scrolls inside the pane', () => {
    render(<Harness />);
    const table = screen.getByRole('table');
    expect(screen.getByRole('region', { name: /Line Items rows, scroll sideways/ })).toContainElement(table);
    expect(within(table).getByRole('columnheader', { name: /Amount/ })).toBeInTheDocument();
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(2);
    expect(screen.queryByText('Line Items · Row 2 · Amount')).toBeNull();
  });

  it('filters the rows of a table to those that need review', () => {
    render(<Harness />);
    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Needs review' }));
    expect(screen.getAllByRole('row')).toHaveLength(2);
  });

  it('shows Table Confidence and status, and a tick button only for rows that need review', () => {
    render(<Harness />);
    expect(screen.getByText('Table Confidence: 51%')).toBeInTheDocument();
    expect(screen.getByText('Status: 1 row(s) need review')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Row' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Accept row 1' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Accept row 2' })).toHaveTextContent('✓');
  });

  it('has a Validate all button that validates every cell still needing review', () => {
    const onValidate = vi.fn();
    render(<Harness onValidate={onValidate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Validate all' }));
    expect(onValidate).toHaveBeenCalled();
  });

  it('adds a row and deletes a row through the table', () => {
    const onAddRow = vi.fn();
    const onDeleteRow = vi.fn();
    render(<Harness onAddRow={onAddRow} onDeleteRow={onDeleteRow} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Add row' }));
    expect(onAddRow).toHaveBeenCalledWith('LineItems');
    fireEvent.click(screen.getByRole('button', { name: 'Delete row 2' }));
    expect(onDeleteRow).toHaveBeenCalledWith('LineItems', 2, 2);
  });

  it('shows a table with no rows so a row can be added', () => {
    const onAddRow = vi.fn();
    render(<Harness fields={FIELDS.filter((f) => !f.schemaPath?.startsWith('LineItems'))} issues={[]} onAddRow={onAddRow} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Add row' }));
    expect(onAddRow).toHaveBeenCalled();
  });

  it('keeps the table structure under the top Needs Review filter, with only the pending rows', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Needs Review' }));
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(2); // header + the one row that needs review
    expect(within(table).getByRole('columnheader', { name: /Amount/ })).toBeInTheDocument();
    expect(screen.queryByText('Payment Terms')).toBeNull();
  });

  it('drops a table from the Needs Review filter once none of its rows is pending', () => {
    const resolved = FIELDS.map((f) => (f.fieldId === 'f7' ? { ...f, reviewStatus: 'Validated' as const } : f));
    render(<Harness fields={resolved} issues={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Needs Review' }));
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('edits a table cell in place', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Amount, row 1'), { target: { value: '4' } });
    expect(screen.getByLabelText('Amount, row 1')).toHaveValue('4');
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

  it('keeps groups with error marking and required asterisks', () => {
    render(<Harness />);
    expect(within(screen.getByRole('region', { name: 'Group Payment' })).getByRole('button', { name: /Payment/ })).toHaveClass('review-form__toggle--error');
    expect(within(screen.getByLabelText('Invoice Number value').closest('article')!).getByLabelText('required')).toBeInTheDocument();
  });

  it('lists rule errors and moves to the next error, focusing it', () => {
    render(<Harness />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Rule Errors' })).getByRole('button', { name: 'Invoice number must start with INV-2. - go to Invoice Number' }));
    expect(screen.getByLabelText('Invoice Number value')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
    expect(screen.getByLabelText('Amount, row 2')).toHaveFocus();
  });

  it('keeps moving through every error, wrapping at the end', () => {
    const issues: ReviewValidationIssue[] = [
      ...ISSUES,
      { fieldName: 'Iban', ruleId: 'r2', code: 'Pattern', severity: 'error', message: 'Terms are not allowed.' },
    ];
    render(<Harness issues={issues} />);
    const visited: (string | null)[] = [];
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
      visited.push(screen.getByTestId('selected').textContent);
    }
    expect(new Set(visited).size).toBeGreaterThan(2);
  });

  it('also stops on a required field left empty', () => {
    render(<Harness />);
    const visited: (string | null)[] = [];
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next error' }));
      visited.push(screen.getByTestId('selected').textContent);
    }
    expect(visited).toEqual(['f7', 'f1', 'f8']);
  });

  it('keeps a validated field read-only until Edit is chosen', () => {
    const validated = FIELDS.map((f) => (f.fieldId === 'f1' ? { ...f, reviewStatus: 'Validated' as const, validationStatusLabel: 'Validated' } : f));
    render(<Harness fields={validated} />);
    const input = screen.getByLabelText('Invoice Number value');
    expect(input).toHaveAttribute('readonly');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Invoice Number' }));
    expect(screen.getByLabelText('Invoice Number value')).not.toHaveAttribute('readonly');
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
