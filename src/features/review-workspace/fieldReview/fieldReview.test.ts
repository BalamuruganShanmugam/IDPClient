import { describe, expect, it } from 'vitest';
import { approvalGate, computeReviewProgress, liveReviewState, resolveWithAction, reviewReasonLabel, toFieldReviewStatus } from './fieldReview';
import { summarizeExports, toExportStatus } from './exportStatus';
import { showsExportStatus } from './exportsFlag';

describe('toFieldReviewStatus', () => {
  it.each([
    ['AutoAccepted', 'AutoAccepted'], ['Auto Accepted', 'AutoAccepted'], ['Validated', 'Validated'], ['Valid', 'Validated'],
    ['Corrected', 'Corrected'], ['Modified', 'Corrected'], ['NeedsReview', 'NeedsReview'], ['Missing', 'NeedsReview'],
    [undefined, 'NeedsReview'], ['weird', 'NeedsReview'],
  ])('%s -> %s', (raw, expected) => expect(toFieldReviewStatus(raw)).toBe(expected));
});

describe('reviewReasonLabel', () => {
  it('maps server reasons to reviewer-friendly text', () => {
    expect(reviewReasonLabel('LowConfidence')).toBe('Low Confidence OCR');
    expect(reviewReasonLabel('ValidationError')).toBe('Validation Failure');
    expect(reviewReasonLabel('MissingRequiredField')).toBe('Required Field Missing');
    expect(reviewReasonLabel('ManualReviewRequired')).toBe('Manual Review Required');
    expect(reviewReasonLabel('ClassificationUncertain')).toBe('Classification Ambiguous');
  });
  it('spaces unknown codes and returns null for empty', () => {
    expect(reviewReasonLabel('SomethingNew')).toBe('Something New');
    expect(reviewReasonLabel('')).toBeNull();
    expect(reviewReasonLabel(null)).toBeNull();
  });
});

const f = (fieldId: string, status: Parameters<typeof computeReviewProgress>[0][number]['status']) => ({ fieldId, status });

describe('computeReviewProgress', () => {
  it('matches the brief example (12 fields, 92% style formula)', () => {
    const fields = [
      ...Array.from({ length: 5 }, (_, i) => f(`a${i}`, 'AutoAccepted')),
      ...Array.from({ length: 4 }, (_, i) => f(`v${i}`, 'Validated')),
      ...Array.from({ length: 2 }, (_, i) => f(`c${i}`, 'Corrected')),
      f('n0', 'NeedsReview'),
    ];
    expect(computeReviewProgress(fields)).toEqual({ total: 12, autoAccepted: 5, validated: 4, corrected: 2, needsReview: 1, completePct: 92 });
  });
  it('is 0% with no fields and 100% when nothing needs review', () => {
    expect(computeReviewProgress([]).completePct).toBe(0);
    expect(computeReviewProgress([f('a', 'AutoAccepted'), f('b', 'Validated')]).completePct).toBe(100);
  });
  it('counts locally edited fields as Corrected', () => {
    const p = computeReviewProgress([f('a', 'NeedsReview'), f('b', 'NeedsReview')], new Set(['a']));
    expect(p).toMatchObject({ corrected: 1, needsReview: 1, completePct: 50 });
  });
});

describe('approvalGate', () => {
  it('blocks approval while fields need review, with singular/plural text', () => {
    expect(approvalGate(computeReviewProgress([f('a', 'NeedsReview')]))).toEqual({ canApprove: false, message: '1 field still requires review.' });
    expect(approvalGate(computeReviewProgress([f('a', 'NeedsReview'), f('b', 'NeedsReview')]))).toEqual({ canApprove: false, message: '2 fields still require review.' });
  });
  it('allows approval when none remain', () => {
    expect(approvalGate(computeReviewProgress([f('a', 'Validated')]))).toEqual({ canApprove: true, message: 'Review Completed. Document can now be approved.' });
  });
});

describe('resolveWithAction (saved Validate/Edit stays resolved when the server still says NeedsReview)', () => {
  it('maps NeedsReview by action and leaves other statuses alone', () => {
    expect(resolveWithAction('NeedsReview', 'Validate')).toBe('Validated');
    expect(resolveWithAction('NeedsReview', 'Edit')).toBe('Corrected');
    expect(resolveWithAction('NeedsReview')).toBe('NeedsReview');
    expect(resolveWithAction('AutoAccepted', 'Validate')).toBe('AutoAccepted');
  });
  it('lets approval proceed once every NeedsReview field has a saved action', () => {
    const fields = [{ fieldId: 'a', confidencePct: 50, status: 'NeedsReview' as const }, { fieldId: 'b', confidencePct: 60, status: 'NeedsReview' as const }];
    expect(liveReviewState(fields, { a: 'Validate', b: 'Edit' }).gate.canApprove).toBe(true);
    expect(liveReviewState(fields, { a: 'Validate' }).gate.canApprove).toBe(false);
  });
});

describe('export status', () => {
  it('defaults to NotExported and maps variants', () => {
    expect(toExportStatus(undefined)).toBe('NotExported');
    expect(toExportStatus('Export Failed')).toBe('ExportFailed');
    expect(toExportStatus('exported')).toBe('Exported');
    expect(toExportStatus('Queued')).toBe('Queued');
  });
  it('maps server S-009A statuses and limits display to Completed documents', () => {
    expect(toExportStatus('Pending')).toBe('Queued');
    expect(toExportStatus('FailedPermanent')).toBe('ExportFailed');
    expect(showsExportStatus('Completed')).toBe(true);
    expect(showsExportStatus('Rejected')).toBe(false);
    expect(showsExportStatus('InReview')).toBe(false);
  });
  it('summarizes counts excluding NotExported', () => {
    expect(summarizeExports([{ exportStatus: 'Queued' }, { exportStatus: 'Exported' }, { exportStatus: 'Exported' }, {}, { exportStatus: 'ExportFailed' }]))
      .toEqual({ Queued: 1, Exporting: 0, Exported: 2, ExportFailed: 1 });
  });
});


describe('liveReviewState (what the bar, the Approve button and the dialog all read)', () => {
  const fields = [
    { fieldId: 'a', confidencePct: 60, status: 'NeedsReview' as const },
    { fieldId: 'b', confidencePct: 95, status: 'AutoAccepted' as const },
  ];
  it('blocks while a Needs Review field is untouched', () => {
    const live = liveReviewState(fields, {});
    expect(live.progress.needsReview).toBe(1);
    expect(live.gate.canApprove).toBe(false);
    expect(live.unresolvedLowConfidence).toBe(1);
  });
  it('an unsaved Validate resolves the field, so the gate opens and low confidence no longer counts', () => {
    const live = liveReviewState(fields, { a: 'Validate' });
    expect(live.progress).toMatchObject({ needsReview: 0, validated: 1, completePct: 100 });
    expect(live.gate.canApprove).toBe(true);
    expect(live.unresolvedLowConfidence).toBe(0);
  });
  it('an edited field arrives as Corrected and also opens the gate', () => {
    const live = liveReviewState([{ ...fields[0], status: 'Corrected' }, fields[1]], { a: 'Edit' });
    expect(live.progress).toMatchObject({ needsReview: 0, corrected: 1 });
    expect(live.gate.canApprove).toBe(true);
    expect(live.unresolvedLowConfidence).toBe(0);
  });
  it('Validate does not rewrite a field that is not Needs Review', () => {
    expect(liveReviewState([{ fieldId: 'b', confidencePct: 95, status: 'AutoAccepted' }], { b: 'Validate' }).progress.autoAccepted).toBe(1);
  });
});
