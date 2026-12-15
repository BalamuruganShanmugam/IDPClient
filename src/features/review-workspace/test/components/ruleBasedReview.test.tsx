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
});

describe('approve dialog rule gate', () => {
  it('does not block approval on a rule that could not run', () => {
    render(<ApproveReviewDialog open onClose={() => {}} submitting={false} dirtyCount={0} documentName="a.pdf" onSubmit={() => {}} ruleIssues={[{ ...ERROR, evaluation: 'notEvaluated' }]} />);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  const base = { open: true, onClose: () => {}, submitting: false, dirtyCount: 0, documentName: 'a.pdf' };
});
