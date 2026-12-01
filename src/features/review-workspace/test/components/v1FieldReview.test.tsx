// IDP V1: field cards (status, reason, Validate / Edit), progress widget, approval gate, export info, audit rows.
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { ReviewProgressWidget } from '../../components/ReviewProgressWidget';
import { ApproveReviewDialog, AssignReviewDialog, RejectReviewDialog } from '../../components/ReviewOutcomeDialogs';
import { approvalGate, computeReviewProgress } from '../../fieldReview/fieldReview';
import { ExportInformation } from '../../fieldReview/ExportInformation';
import { ExportStatusBadge } from '../../fieldReview/ExportStatusBadge';
import { toAuditTrailRows } from '../../fieldReview/auditTrail';
import type { ReviewAuditEntry } from '../../types/review';

afterEach(cleanup);

const card = (o: Partial<ReviewFieldCard> = {}): ReviewFieldCard => ({
  fieldId: 'f1', fieldName: 'Subtotal', fieldValue: '$12,600', confidencePct: 30, pageNumber: 1,
  validationStatusLabel: 'Needs Review', reviewStatus: 'NeedsReview', reviewReason: 'Low Confidence OCR',
  isDirty: false, originalValue: '$12,600', hasLocation: false, locationMetadata: null, ...o,
});

const renderPanel = (fields: ReviewFieldCard[], extra: Partial<Parameters<typeof ExtractionReviewPanel>[0]> = {}) =>
  render(<ExtractionReviewPanel fields={fields} editable saving={false} onSelect={() => {}} onChange={() => {}} onValidate={() => {}} {...extra} />);

describe('field card', () => {
  it('shows value, confidence, status, reason and Validate / Edit for a NeedsReview field', () => {
    renderPanel([card()]);
    expect(screen.getByLabelText('Subtotal value')).toHaveValue('$12,600');
    expect(screen.getByText(/Confidence: 30%/)).toBeInTheDocument();
    expect(screen.getByText('Status: Needs Review')).toBeInTheDocument();
    expect(screen.getByText('Reason: Low Confidence OCR')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Validate Subtotal' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Edit Subtotal' })).toBeEnabled();
  });

  it('Validate calls onValidate with the field and does not select the card twice', async () => {
    const onValidate = vi.fn();
    renderPanel([card()], { onValidate });
    await userEvent.click(screen.getByRole('button', { name: 'Validate Subtotal' }));
    expect(onValidate).toHaveBeenCalledWith(expect.objectContaining({ fieldId: 'f1' }));
  });

  it('Edit focuses the value input', async () => {
    renderPanel([card()]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Subtotal' }));
    expect(screen.getByLabelText('Subtotal value')).toHaveFocus();
  });

  it.each([
    ['AutoAccepted', 'Status: Auto Accepted'],
    ['Validated', 'Status: Validated'],
    ['Corrected', 'Status: Corrected'],
  ] as const)('%s fields show their status and no Validate action or reason', (reviewStatus, text) => {
    renderPanel([card({ reviewStatus, validationStatusLabel: reviewStatus, reviewReason: 'Low Confidence OCR' })]);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Validate Subtotal/ })).toBeNull();
    expect(screen.queryByText(/Reason:/)).toBeNull();
  });

  it('read-only mode hides the actions', () => {
    renderPanel([card()], { editable: false });
    expect(screen.queryByRole('button', { name: 'Validate Subtotal' })).toBeNull();
  });

  it('shows the original value for a corrected field', () => {
    renderPanel([card({ reviewStatus: 'Corrected', validationStatusLabel: 'Corrected', fieldValue: '$787.50', originalValue: '$700' })]);
    expect(screen.getByText(/Original:/)).toHaveTextContent('Original: $700');
    expect(screen.getByLabelText('Subtotal value')).toHaveValue('$787.50');
  });

  it('a locally edited field is Corrected before it is saved', () => {
    renderPanel([card({ isDirty: true, fieldValue: '$13,000' })]);
    expect(screen.getByText('Status: Corrected')).toBeInTheDocument();
  });

  it('Needs Review filter lists only unresolved fields', async () => {
    renderPanel([card(), card({ fieldId: 'f2', fieldName: 'Tax', reviewStatus: 'Validated', validationStatusLabel: 'Validated' })]);
    await userEvent.click(screen.getByRole('button', { name: 'Needs Review' }));
    expect(screen.getByLabelText('Subtotal value')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tax value')).toBeNull();
  });
});

describe('review progress widget', () => {
  it('shows counts, percentage and the blocking message', () => {
    const progress = computeReviewProgress([
      { fieldId: 'a', status: 'AutoAccepted' }, { fieldId: 'b', status: 'Validated' },
      { fieldId: 'c', status: 'NeedsReview' }, { fieldId: 'd', status: 'NeedsReview' },
    ]);
    render(<ReviewProgressWidget progress={progress} gate={approvalGate(progress)} />);
    const region = screen.getByRole('region', { name: 'Review progress' });
    expect(within(region).getByText('Total Fields').nextSibling).toHaveTextContent('4');
    expect(within(region).getByText('Needs Review').nextSibling).toHaveTextContent('2');
    expect(within(region).getByText('Auto Accepted').nextSibling).toHaveTextContent('1');
    expect(within(region).getByText('Validated').nextSibling).toHaveTextContent('1');
    expect(within(region).getByText('Corrected').nextSibling).toHaveTextContent('0');
    expect(within(region).getByText('50% Complete')).toBeInTheDocument();
    expect(within(region).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(within(region).getByRole('progressbar').firstElementChild).toHaveStyle({ width: '50%' });
    expect(within(region).getByRole('status')).toHaveTextContent('2 fields still require review.');
  });

  it('shows the completion message when nothing needs review', () => {
    const progress = computeReviewProgress([{ fieldId: 'a', status: 'Corrected' }]);
    render(<ReviewProgressWidget progress={progress} gate={approvalGate(progress)} />);
    expect(screen.getByText('100% Complete')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Review Completed. Document can now be approved.');
  });
});

describe('review progress chips', () => {
  it('flags Needs Review in the alert tone only while fields remain', () => {
    const open = computeReviewProgress([{ fieldId: 'a', status: 'NeedsReview' }]);
    const { unmount } = render(<ReviewProgressWidget progress={open} gate={approvalGate(open)} />);
    expect(screen.getByText('Needs Review').closest('.review-progress__chip')).toHaveClass('review-progress__chip--bad');
    unmount();
    const done = computeReviewProgress([{ fieldId: 'a', status: 'Validated' }]);
    render(<ReviewProgressWidget progress={done} gate={approvalGate(done)} />);
    expect(screen.getByText('Needs Review').closest('.review-progress__chip')).toHaveClass('review-progress__chip--warn');
  });

  it('handles an empty field list without NaN or a broken bar', () => {
    const empty = computeReviewProgress([]);
    render(<ReviewProgressWidget progress={empty} gate={approvalGate(empty)} />);
    expect(screen.getByText('0% Complete')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });
});

describe('approve dialog summary', () => {
  const base = { open: true, onClose: () => {}, onSubmit: () => {}, submitting: false, dirtyCount: 0, documentName: 'a.pdf' };
  it('shows the live review counts next to the existing summary', () => {
    render(<ApproveReviewDialog {...base} summary={{ totalFields: 12, validatedFields: 4, modifiedFields: 2, lowConfidenceFields: 1, validationIssues: 0, autoAcceptedFields: 5, correctedFields: 2, needsReviewFields: 1, completePct: 92 }} />);
    for (const text of ['Total Fields: 12', 'Review Complete: 92%', 'Auto Accepted Fields: 5', 'Validated Fields: 4', 'Corrected Fields: 2', 'Needs Review Fields: 1', 'Low Confidence Fields: 1', 'Validation Issues: 0']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
  it('is not blocked, and shows no stale error, once every field is resolved', () => {
    render(<ApproveReviewDialog {...base} summary={{ totalFields: 1, validatedFields: 0, modifiedFields: 1, lowConfidenceFields: 0, validationIssues: 0, correctedFields: 1, needsReviewFields: 0, completePct: 100 }} />);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Resolve the following/)).toBeNull();
  });
  it('blocks with a clear count and no empty "Resolve the following" list while fields still need review', () => {
    render(<ApproveReviewDialog {...base} summary={{ totalFields: 3, validatedFields: 0, modifiedFields: 0, lowConfidenceFields: 2, validationIssues: 2 }} />);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('2 fields still require review');
    expect(screen.queryByText(/Resolve the following/)).toBeNull();
    expect(screen.queryByText(/validation issues and cannot/)).toBeNull();
  });
  it('uses the singular for one field and lists real field errors when present', () => {
    render(<ApproveReviewDialog {...base} blockingErrors={['Total: Invalid amount']} summary={{ totalFields: 1, validatedFields: 0, modifiedFields: 0, lowConfidenceFields: 1, validationIssues: 1 }} />);
    expect(screen.getByText(/1 field still requires review/)).toBeInTheDocument();
    expect(screen.getByText('Resolve the following before approving:')).toBeInTheDocument();
    expect(screen.getByText('Total: Invalid amount')).toBeInTheDocument();
  });
  it('still renders the original summary for callers that do not pass the new counts', () => {
    render(<ApproveReviewDialog {...base} summary={{ totalFields: 3, validatedFields: 1, modifiedFields: 0, lowConfidenceFields: 0, validationIssues: 0 }} />);
    expect(screen.getByText('Validated Fields: 1')).toBeInTheDocument();
    expect(screen.queryByText(/Needs Review Fields/)).toBeNull();
    expect(screen.queryByText(/Review Complete:/)).toBeNull();
  });
});

describe('export information', () => {
  it('shows destination, mapping and status', () => {
    render(<ExportInformation info={{ exportStatus: 'Exported', exportDestination: 'Custom API', exportMappingName: 'Invoice API' }} />);
    expect(screen.getByText('Custom API')).toBeInTheDocument();
    expect(screen.getByText('Invoice API')).toBeInTheDocument();
    expect(screen.getByLabelText('Export status: Exported')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the failure details when the export failed', () => {
    render(<ExportInformation info={{ exportStatus: 'ExportFailed', exportFailureMessage: 'Endpoint returned 502', exportLastAttemptAt: '2026-11-13T19:30:00Z', exportRetryAvailable: true }} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Endpoint returned 502');
    expect(alert).toHaveTextContent('Retry available');
  });

  it('older servers without export fields render Not Exported with dashes', () => {
    render(<ExportInformation info={{}} />);
    expect(screen.getByLabelText('Export status: Not Exported')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it.each([['Queued', 'Queued'], ['Exporting', 'Exporting'], ['Exported', 'Exported'], ['ExportFailed', 'Export Failed'], [undefined, 'Not Exported']])('badge %s -> %s', (status, label) => {
    render(<ExportStatusBadge status={status} />);
    expect(screen.getByLabelText(`Export status: ${label}`)).toBeInTheDocument();
  });
});

describe('audit trail rows', () => {
  const entry = (o: Partial<ReviewAuditEntry> = {}): ReviewAuditEntry => ({
    auditId: 'A1', reviewId: 'R1', tenantId: 't', eventType: 'FieldModified', occurredAt: '2026-11-13T19:30:00Z',
    actor: { id: 'u', name: 'John', role: 'Reviewer' },
    fieldChanges: [{
      fieldId: 'f1', fieldName: 'Tax',
      before: { fieldValue: '$700', validationStatus: 'NeedsReview', locationMetadata: null },
      after: { fieldValue: '$787.50', validationStatus: 'Corrected', locationMetadata: null },
    }],
    ...o,
  });

  it('maps original / current value, reviewer and time (brief example)', () => {
    expect(toAuditTrailRows([entry()])).toEqual([{
      key: 'A1:f1', fieldName: 'Tax', action: 'Corrected', originalValue: '$700', currentValue: '$787.50', reviewedBy: 'John', reviewedOn: '2026-11-13T19:30:00Z',
    }]);
  });
  it('treats a changed value as Corrected even with a legacy status', () => {
    const e = entry();
    e.fieldChanges![0].after.validationStatus = 'NeedsReview';
    expect(toAuditTrailRows([e])[0].action).toBe('Corrected');
  });
  it('a validated field keeps its value and reports Validated', () => {
    const e = entry();
    e.fieldChanges![0] = { fieldId: 'f2', fieldName: 'Total', before: { fieldValue: '5', validationStatus: 'NeedsReview', locationMetadata: null }, after: { fieldValue: '5', validationStatus: 'Validated', locationMetadata: null } };
    expect(toAuditTrailRows([e])[0]).toMatchObject({ action: 'Validated', originalValue: '5', currentValue: '5' });
  });
  it('entries without field changes produce no rows', () => {
    expect(toAuditTrailRows([entry({ fieldChanges: undefined })])).toEqual([]);
  });
});


describe('reject dialog (real shell, not mocked)', () => {
  const setup = (over: Partial<Parameters<typeof RejectReviewDialog>[0]> = {}) => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    render(<RejectReviewDialog open onClose={onClose} onSubmit={onSubmit} submitting={false} dirtyCount={0} documentName="a.pdf" {...over} />);
    const dialog = screen.getByRole('dialog', { name: 'Reject review' });
    return { onSubmit, onClose, dialog, reject: () => within(dialog).getByRole('button', { name: 'Reject' }) };
  };

  it('keeps Reject disabled until BOTH a reason and comments are provided', async () => {
    const { reject, dialog } = setup();
    const user = userEvent.setup();
    expect(reject()).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Poor Document Quality');
    expect(reject()).toBeDisabled(); // reason only
    await user.type(within(dialog).getByLabelText('Rejection comments'), 'Blurry scan');
    expect(reject()).toBeEnabled();
    await user.clear(within(dialog).getByLabelText('Rejection comments'));
    expect(reject()).toBeDisabled(); // comments cleared again
  });

  it('stays disabled for whitespace-only comments', async () => {
    const { reject, dialog } = setup();
    const user = userEvent.setup();
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Other');
    await user.type(within(dialog).getByLabelText('Rejection comments'), '   ');
    expect(reject()).toBeDisabled();
  });

  it('submits the chosen reason and trimmed comments', async () => {
    const { onSubmit, reject, dialog } = setup();
    const user = userEvent.setup();
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Incorrect Extraction');
    await user.type(within(dialog).getByLabelText('Rejection comments'), '  wrong total  ');
    await user.click(reject());
    expect(onSubmit).toHaveBeenCalledWith('Incorrect Extraction', 'wrong total', false);
  });

  it('shows Rejecting… and cannot be clicked while submitting', async () => {
    const { dialog } = setup({ submitting: true });
    expect(within(dialog).getByRole('button', { name: 'Rejecting Document...' })).toBeDisabled();
  });

  it('closes with Escape, the close button and Cancel', async () => {
    const { onClose, dialog } = setup();
    const user = userEvent.setup();
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('warns that unsaved field changes are not kept', () => {
    const { dialog } = setup({ dirtyCount: 2 });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('2 unsaved field changes will not be sent with the rejection.');
  });
});

describe('approve and reject dialog copy (V1)', () => {
  const approveBase = { open: true, onClose: () => {}, onSubmit: () => {}, submitting: false, dirtyCount: 0, documentName: 'a.pdf' };
  it('asks for confirmation with the V1 wording', () => {
    render(<ApproveReviewDialog {...approveBase} />);
    const dialog = screen.getByRole('dialog', { name: 'Approve review' });
    expect(within(dialog).getByRole('heading', { name: 'Approve Document' })).toBeInTheDocument();
    expect(within(dialog).getByText('Are you sure you want to approve this document?')).toBeInTheDocument();
    expect(within(dialog).getByText('This action will complete the review process.')).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/marked as Approved/i); // V1 has no Approved state
  });
  it('shows Completing Review... and disables Approve and Cancel while pending', () => {
    render(<ApproveReviewDialog {...approveBase} submitting />);
    const dialog = screen.getByRole('dialog', { name: 'Approve review' });
    expect(within(dialog).getByRole('button', { name: 'Completing Review...' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
  it('shows the server message inside the Approve dialog', () => {
    render(<ApproveReviewDialog {...approveBase} error="Document contains unresolved review fields." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Document contains unresolved review fields.');
  });
  it('titles the reject dialog Reject Document and shows Rejecting Document... while pending', () => {
    render(<RejectReviewDialog open onClose={() => {}} onSubmit={() => {}} submitting dirtyCount={0} documentName="a.pdf" />);
    const dialog = screen.getByRole('dialog', { name: 'Reject review' });
    expect(within(dialog).getByRole('heading', { name: 'Reject Document' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Rejecting Document...' })).toBeDisabled();
  });
});

describe('reject dialog unsaved-change warning', () => {
  const base = { open: true, onClose: () => {}, onSubmit: () => {}, submitting: false, documentName: 'a.pdf' };
  it('says plainly that rejecting does not save the edits, singular and plural', () => {
    const { rerender } = render(<RejectReviewDialog {...base} dirtyCount={1} />);
    expect(screen.getByText('1 unsaved field change will not be sent with the rejection.')).toBeInTheDocument();
    expect(screen.getByText(/Rejecting does not save your edits/)).toBeInTheDocument();
    rerender(<RejectReviewDialog {...base} dirtyCount={3} />);
    expect(screen.getByText('3 unsaved field changes will not be sent with the rejection.')).toBeInTheDocument();
  });
  it('offers Save Draft only when the caller supports it, and disables it while saving or rejecting', async () => {
    const onSaveDraft = vi.fn();
    const { rerender } = render(<RejectReviewDialog {...base} dirtyCount={1} />);
    expect(screen.queryByRole('button', { name: 'Save Draft' })).toBeNull(); // older callers: warning only
    rerender(<RejectReviewDialog {...base} dirtyCount={1} onSaveDraft={onSaveDraft} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(onSaveDraft).toHaveBeenCalledTimes(1);
    rerender(<RejectReviewDialog {...base} dirtyCount={1} onSaveDraft={onSaveDraft} savingDraft />);
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    rerender(<RejectReviewDialog {...base} dirtyCount={1} onSaveDraft={onSaveDraft} submitting />);
    expect(screen.getByRole('button', { name: 'Save Draft' })).toBeDisabled();
  });
  it('shows no warning when there is nothing unsaved', () => {
    render(<RejectReviewDialog {...base} dirtyCount={0} onSaveDraft={() => {}} />);
    expect(screen.queryByText(/unsaved field change/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save Draft' })).toBeNull();
  });
});

describe('assign dialog (same shell)', () => {
  const setup = () => {
    const onSubmit = vi.fn();
    render(<AssignReviewDialog open onClose={() => {}} onSubmit={onSubmit} submitting={false} reviewers={[{ id: 'u1', displayName: 'John' }]} />);
    const dialog = screen.getByRole('dialog', { name: 'Assign review' });
    return { onSubmit, dialog, assign: () => within(dialog).getByRole('button', { name: 'Assign' }) };
  };
  it('asks for a reviewer when none is chosen, and does not submit', async () => {
    const { onSubmit, dialog, assign } = setup();
    await userEvent.setup().click(assign());
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A reviewer is required.');
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('submits the chosen reviewer', async () => {
    const { onSubmit, dialog, assign } = setup();
    const user = userEvent.setup();
    await user.selectOptions(within(dialog).getByLabelText(/Reviewer/), 'u1');
    await user.click(assign());
    expect(onSubmit).toHaveBeenCalledWith('u1', '');
  });
});
