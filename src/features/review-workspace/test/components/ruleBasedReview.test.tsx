import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { ApproveReviewDialog } from '../../components/ReviewOutcomeDialogs';
import type { ReviewValidationIssue } from '../../types/review';

// FR-7D.7: rules configured in the Schema tab are enforced in review. Errors mark fields and block approval
// (a reviewer with Review.Override may approve with a reason); warnings are listed and never block.
afterEach(cleanup);

const card = (fieldId: string, fieldName: string, fieldValue: string): ReviewFieldCard => ({
  fieldId, fieldName, fieldValue, confidencePct: 95, pageNumber: 1, validationStatusLabel: 'Auto Accepted', reviewStatus: 'AutoAccepted',
  isDirty: false, hasLocation: false, locationMetadata: null,
});
const FIELDS = [card('f1', 'InvoiceNumber', 'X-1'), card('f2', 'Total', '10')];
const ERROR: ReviewValidationIssue = { fieldName: 'InvoiceNumber', ruleId: 'inv-pattern', code: 'pattern', severity: 'error', message: 'Must start with INV-.' };
const WARNING: ReviewValidationIssue = { fieldName: 'Total', ruleId: 'total-check', code: 'expression', severity: 'warning', message: 'Total looks high.' };

const panel = (issues: ReviewValidationIssue[], highlightFailedFields?: boolean) => render(
  <ExtractionReviewPanel fields={FIELDS} issues={issues} highlightFailedFields={highlightFailedFields} selectedFieldId={null} editable saving={false} onSelect={() => undefined} onChange={() => undefined} />,
);

describe('review panel rule issues', () => {
  // Issue 1: one Error and one Warning expression rule, independent of the empty VendorName field.
  it('shows Rule Errors (1) and Rule Warnings (1) with the reviewer messages', () => {
    const fields = [card('d1', 'Invoice Date', '2024-02-15'), card('d2', 'Due Date', '2024-03-15'), card('t1', 'Total Amount', '$13,608.00'), card('v1', 'Vendor Name', '')];
    render(<ExtractionReviewPanel fields={fields} selectedFieldId={null} editable saving={false} onSelect={() => undefined} onChange={() => undefined} issues={[
      { fieldName: 'invoiceDate', ruleId: 'invoice-date-before-due-date', code: 'expression', severity: 'error', message: 'Invoice Date must be before Due Date' },
      { fieldName: 'totalAmount', ruleId: 'invoice-total', code: 'expression', severity: 'warning', message: 'Total amount mismatch' },
    ]} />);
    const errors = screen.getByRole('region', { name: 'Rule Errors' });
    const warnings = screen.getByRole('region', { name: 'Rule Warnings' });
    expect(within(errors).getByRole('heading')).toHaveTextContent('Rule Errors1');
    expect(within(errors).getAllByRole('listitem')).toHaveLength(1);
    expect(errors).toHaveTextContent('Invoice Date must be before Due Date');
    expect(within(warnings).getByRole('heading')).toHaveTextContent('Rule Warnings1');
    expect(warnings).toHaveTextContent('Total amount mismatch');
    // The field name is shown beside the message and links to the field when it is on the form.
    expect(within(errors).getByRole('button', { name: 'Invoice Date must be before Due Date - go to Invoice Date' })).toBeInTheDocument();
  });

  // Multi-field rule: the message shows on every field the rule reads, and the summary links to each.
  it('shows a multi-field rule on all of its fields', () => {
    const fields = [card('s', 'Subtotal', '100'), card('t', 'Tax', '10'), card('g', 'Total', '500')];
    render(<ExtractionReviewPanel fields={fields} selectedFieldId={null} editable saving={false} onSelect={() => undefined} onChange={() => undefined} issues={[
      { fieldName: 'Total', relatedFields: ['Subtotal', 'Tax'], ruleId: 'sum', code: 'expression', severity: 'error', message: 'Total must equal Subtotal + Tax' },
    ]} />);
    for (const name of ['Subtotal', 'Tax', 'Total']) {
      expect(within(screen.getByRole('region', { name: 'Rule Errors' })).getByRole('button', { name: `Total must equal Subtotal + Tax - go to ${name}` })).toBeInTheDocument();
      expect(screen.getByLabelText(`${name} value`)).toHaveAttribute('aria-invalid', 'true');
    }
  });

  // A rule that could not run because the field it reads was not extracted is not shown (it is not a failure).
  it('does not show a rule that could not run because its field was not extracted', () => {
    panel([{ fieldName: 'Total', ruleId: 'r', code: 'expression', severity: 'error', evaluation: 'notEvaluated', message: 'Total must be above 5000' }]);
    expect(screen.queryByText('Total must be above 5000')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Rule Errors' })).toBeNull();
    expect(screen.getByLabelText('Total value')).not.toHaveAttribute('aria-invalid', 'true');
  });

  // A rule about a field that is neither on the form nor in the schema is a schema design problem, not the reviewer's.
  it('hides a rule issue about a field the reviewer cannot see or fill', () => {
    panel([{ fieldName: 'GhostField', ruleId: 'g', code: 'expression', severity: 'error', message: 'GhostField must be positive' }]);
    expect(screen.queryByText('GhostField must be positive')).toBeNull();
  });

  it('re-checks rules only when the reviewer commits the value (blur or Enter)', () => {
    const onCommit = vi.fn();
    render(<ExtractionReviewPanel fields={FIELDS} selectedFieldId={null} editable saving={false} onSelect={() => undefined} onChange={() => undefined} onCommit={onCommit} />);
    const input = screen.getByLabelText('Total value');
    fireEvent.change(input, { target: { value: '500' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledTimes(2);
  });

  it('lists errors and warnings apart and counts only errors as fields to fix', () => {
    panel([ERROR, WARNING]);
    expect(screen.getByRole('region', { name: 'Rule Errors' })).toHaveTextContent('Must start with INV-.');
    expect(screen.getByRole('region', { name: 'Rule Warnings' })).toHaveTextContent('Total looks high.');
    expect(screen.getByText('1 field to fix')).toBeInTheDocument();
  });

  it('still lists errors but marks no field when the schema turns highlighting off', () => {
    panel([ERROR], false);
    expect(screen.getByRole('region', { name: 'Rule Errors' })).toBeInTheDocument();
    expect(screen.getByText('No errors left to fix.')).toBeInTheDocument();
  });
});

describe('approve dialog rule gate', () => {
  it('does not block approval on a rule that could not run', () => {
    render(<ApproveReviewDialog open onClose={() => {}} submitting={false} dirtyCount={0} documentName="a.pdf" onSubmit={() => {}} ruleIssues={[{ ...ERROR, evaluation: 'notEvaluated' }]} />);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  const base = { open: true, onClose: () => {}, submitting: false, dirtyCount: 0, documentName: 'a.pdf' };

  it('blocks approval on a failing error rule for a reviewer without Review.Override', () => {
    render(<ApproveReviewDialog {...base} onSubmit={() => {}} ruleIssues={[ERROR]} />);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByText(/You need the Review.Override permission/)).toBeInTheDocument();
  });

  it('lets a reviewer with Review.Override approve once a reason is given, and sends the reason', () => {
    const onSubmit = vi.fn();
    render(<ApproveReviewDialog {...base} onSubmit={onSubmit} ruleIssues={[ERROR]} canOverride />);
    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Override reason'), { target: { value: 'Vendor confirmed by phone' } });
    expect(approve).toBeEnabled();
    fireEvent.click(approve);
    expect(onSubmit).toHaveBeenCalledWith('', 'Vendor confirmed by phone');
  });

  it('never blocks on warnings and sends no override reason', () => {
    const onSubmit = vi.fn();
    render(<ApproveReviewDialog {...base} onSubmit={onSubmit} ruleIssues={[WARNING]} />);
    const warnings = screen.getByRole('region', { name: 'Rule Warnings' });
    expect(warnings).toHaveTextContent('Warnings do not block approval.');
    expect(warnings).toHaveTextContent('Total looks high.');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onSubmit).toHaveBeenCalledWith('', undefined);
  });
});
