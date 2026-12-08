// S-004R action dialogs: Approve / Reject / Assign, built on Syncfusion DialogComponent.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';

const MAX_COMMENTS = 1000;
/** Spec 15.1: reason 1-100 characters, notes 1-2000 characters. */
const MAX_REJECT_REASON = 100;
const MAX_REJECT_NOTES = 2000;

const REJECT_REASONS = [
  'Validation Failure',
  'Incorrect Extraction',
  'Incorrect Classification',
  'Low Confidence Extraction',
  'Poor Document Quality',
  'Missing Information',
  'Duplicate Document',
  'Other',
] as const;

type ShellProps = {
  open: boolean;
  header: string;
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// A React portal, not Syncfusion's DialogComponent: that component relocates its DOM outside React's tree, so React
// onChange / onClick handlers inside it never fire (typed comments never reached state and Reject stayed disabled).
// The portal keeps events delegated through React; this shell adds overlay, Escape, focus trap and focus restore.
function DialogShell({ open, header, label, onClose, children, footer }: ShellProps) {
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;
    if (node) (node.querySelector<HTMLElement>('textarea, input, select, button') ?? node).focus();
    return () => { previous?.focus?.(); };
  }, [open]);

  if (!open) return null;

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) { event.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(
    <div className="review-dialog__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="review-dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div className="review-dialog__header">
          <h2 className="review-dialog__title">{header}</h2>
          <button type="button" className="review-dialog__close" aria-label="Close dialog" onClick={onClose}>×</button>
        </div>
        <div className="review-dialog__body">{children}</div>
        <div className="review-dialog__actions">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ApproveReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  dirtyCount,
  documentName,
  reviewStatus,
  summary,
  blockingErrors = [],
  error,
  ruleIssues = [],
  canOverride = false,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (comments: string, overrideReason?: string) => void;
  submitting: boolean;
  dirtyCount: number;
  documentName: string;
  reviewStatus?: string;
  /** Rules the document fails; errors block approval, warnings are shown only. */
  ruleIssues?: Array<{ fieldName: string; ruleId: string; severity: string; message: string; evaluation?: string | null }>;
  /** Holds Review.Override: may approve despite error-severity rules, with a reason. */
  canOverride?: boolean;
  summary?: {
    totalFields: number; validatedFields: number; modifiedFields: number; lowConfidenceFields: number; validationIssues: number;
    /** Live review progress (same source as the progress bar); optional so older callers keep working. */
    autoAcceptedFields?: number; correctedFields?: number; needsReviewFields?: number; completePct?: number;
  };
  /** Required-field validation failures; any entry blocks approval. */
  blockingErrors?: string[];
  /** Why the last approve attempt failed (the server's own message); shown inside the dialog. */
  error?: string | null;
}) {
  const [comments, setComments] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  useEffect(() => { if (open) { setComments(''); setOverrideReason(''); } }, [open]);
  // === Phase 2 - Rules Approval Validation (Reserved for future release) ===
  // A rule that could not run (an input is missing) is neither a failure nor a warning, and never blocks approval.
  // const ranIssues = ruleIssues.filter((i) => i.evaluation !== 'notEvaluated');
  // const ruleErrors = ranIssues.filter((i) => i.severity.toLowerCase() === 'error');
  // const ruleWarnings = ranIssues.filter((i) => i.severity.toLowerCase() !== 'error');
  // const needsOverride = ruleErrors.length > 0;
  // const overrideMissing = needsOverride && (!canOverride || overrideReason.trim() === '');
  // === End Phase 2 - Rules Approval Validation ===
  const needsOverride = false;
  const overrideMissing = false;
  const hasIssues = Boolean(summary && summary.validationIssues > 0);
  const blocked = blockingErrors.length > 0 || hasIssues || overrideMissing;
  const tooLong = comments.length > MAX_COMMENTS;
  if (!open) return null;
  // === Phase 2 - Rules Approval Validation (Reserved for future release) ===
  // Same layout as the admin Invite user dialog: title, short note, labelled fields, grouped content, actions bottom right.
  // const issueCard = (title: string, tone: 'error' | 'warning', list: typeof ruleIssues, note: string) => (
  //   <section className={`rule-issues rule-issues--${tone}`} aria-label={title}>
  //     <h3 className="rule-issues__title">
  //       <span className="rule-issues__icon" aria-hidden="true">{tone === 'error' ? '!' : 'i'}</span>
  //       {title}
  //       <span className="rule-issues__count">{list.length}</span>
  //     </h3>
  //     <p className="note approve-dialog__card-note">{note}</p>
  //     <ul className="rule-issues__list">
  //       {list.map((i) => (
  //         <li key={`${i.ruleId}-${i.fieldName}`} className="rule-issues__item">
  //           <span className="rule-issues__message">{i.message}</span>
  //           <span className="rule-issues__field rule-issues__field--static">{i.fieldName}</span>
  //         </li>
  //       ))}
  //     </ul>
  //   </section>
  // );
  // === End Phase 2 - Rules Approval Validation ===
  return (
    <ModalShell label="Approve review" width="560px" onClose={submitting ? undefined : onClose}>
      <h2 style={{ marginTop: 0 }}>Approve Document</h2>
      <p className="note">
        <span>Are you sure you want to approve this document?</span>{' '}
        <span>This action will complete the review process.</span>
      </p>

      <div className="card approve-dialog__document">
        <div>
          <span className="approve-dialog__caption">Document</span>
          <strong className="approve-dialog__document-name">{documentName}</strong>
        </div>
        {reviewStatus && (
          <div>
            <span className="approve-dialog__caption">Review Status</span>
            <strong>{reviewStatus}</strong>
          </div>
        )}
      </div>

      {summary && (
        <section aria-label="Validation Summary" className="approve-dialog__section">
          <h3 className="approve-dialog__heading">Validation Summary</h3>
          <ul className="approve-dialog__summary">
            <li>Total Fields: {summary.totalFields}</li>
            {summary.completePct !== undefined && <li>Review Complete: {summary.completePct}%</li>}
            {summary.autoAcceptedFields !== undefined && <li>Auto Accepted Fields: {summary.autoAcceptedFields}</li>}
            <li>Validated Fields: {summary.validatedFields}</li>
            {summary.correctedFields !== undefined && <li>Corrected Fields: {summary.correctedFields}</li>}
            {summary.needsReviewFields !== undefined && <li>Needs Review Fields: {summary.needsReviewFields}</li>}
            <li>Modified Fields: {summary.modifiedFields}</li>
            <li>Low Confidence Fields: {summary.lowConfidenceFields}</li>
            <li>Validation Issues: {summary.validationIssues}</li>
          </ul>
        </section>
      )}

      {hasIssues && (
        <div role="alert" className="error-text approve-dialog__alert">
          {summary && summary.validationIssues === 1
            ? '1 field still requires review and the document cannot be approved yet.'
            : `${summary?.validationIssues ?? 0} fields still require review and the document cannot be approved yet.`}
        </div>
      )}

      {/* === Phase 2 - Rules Approval Validation (Reserved for future release) === */}
      {/* {needsOverride && (
        <div role="alert" className="approve-dialog__section">
          {issueCard('Rule Errors', 'error', ruleErrors, canOverride
            ? `${ruleErrors.length} validation rule${ruleErrors.length === 1 ? '' : 's'} failed. Give a reason to approve anyway; it is recorded in the audit trail.`
            : `${ruleErrors.length} validation rule${ruleErrors.length === 1 ? '' : 's'} failed. You need the Review.Override permission to approve anyway, or correct the values.`)}
        </div>
      )}
      {needsOverride && canOverride && (
        <label className="field approve-dialog__section">
          <span>Override reason</span>
          <textarea rows={2} maxLength={MAX_COMMENTS} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} aria-label="Override reason" aria-required="true" />
          <span className="note">Required. Explain why the document is correct despite the failed rules.</span>
        </label>
      )}
      {ruleWarnings.length > 0 && (
        <div role="status" className="approve-dialog__section">
          {issueCard('Rule Warnings', 'warning', ruleWarnings, 'Warnings do not block approval.')}
        </div>
      )} */}
      {/* === End Phase 2 - Rules Approval Validation === */}

      <label className="field approve-dialog__section">
        <span>Approval comments (optional)</span>
        <textarea rows={3} maxLength={MAX_COMMENTS} value={comments} onChange={(e) => setComments(e.target.value)} aria-label="Approval comments" />
      </label>
      {dirtyCount > 0 && <p role="status" className="note">{dirtyCount} unsaved field change(s) will be sent with the approval.</p>}
      {blockingErrors.length > 0 && (
        <div role="alert" className="error-text approve-dialog__alert">
          <p>Resolve the following before approving:</p>
          <ul>{blockingErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {error && <p role="alert" className="error-text approve-dialog__alert">{error}</p>}

      <div className="bar" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button type="button" className="btn" onClick={onClose} disabled={submitting}>Cancel</button>
        <button type="button" className="btn pri" onClick={() => onSubmit(comments.trim(), needsOverride ? overrideReason.trim() : undefined)} disabled={submitting || blocked || tooLong}>
          {submitting ? 'Completing Review...' : 'Approve'}
        </button>
      </div>
    </ModalShell>
  );
}

export function RejectReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  dirtyCount,
  documentName,
  error,
  onSaveDraft,
  savingDraft = false,
}: {
  open: boolean;
  onClose: () => void;
  documentName: string;
  onSubmit: (reason: string, notes: string, requiresReExtraction: boolean) => void;
  submitting: boolean;
  dirtyCount: number;
  /** Saves the reviewer's unsaved edits as a draft without leaving the dialog. Hidden when not provided. */
  onSaveDraft?: () => void;
  savingDraft?: boolean;
  /** Why the last reject attempt failed (conflict, lock lost, server error); shown inside the dialog. */
  error?: string | null;
}) {
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [reExtract, setReExtract] = useState(false);
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReason(''); setNotes(''); setReExtract(false); setTouched(false); } }, [open]);
  const invalid = reason.trim() === '' || reason.length > MAX_REJECT_REASON || notes.trim() === '' || notes.length > MAX_REJECT_NOTES;

  return (
    <DialogShell
      open={open}
      header="Reject Document"
      label="Reject review"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="secondary-button" onClick={onClose} disabled={submitting}>Cancel</button>
          <button
            type="button"
            className="primary-button review-dialog__primary"
            disabled={submitting || invalid}
            onClick={() => { setTouched(true); if (!invalid) onSubmit(reason, notes.trim(), reExtract); }}
          >
            {submitting ? 'Rejecting Document...' : 'Reject'}
          </button>
        </>
      )}
    >
      <label htmlFor="review-reject-reason">Reason *</label>
      <select
        id="review-reject-reason"
        className="review-dialog__select"
        value={reason}
        onChange={(e) => { setReason(e.target.value); setTouched(true); }}
      >
        <option value="">Select a reason</option>
        {REJECT_REASONS.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      {touched && invalid && <p role="alert" className="review-dialog__error">A reason is required.</p>}
      <p className="review-dialog__label">Document</p>
      <p><strong>{documentName}</strong></p>
      <label htmlFor="review-reject-notes">Comments *</label>
      <textarea id="review-reject-notes" className="e-input" rows={3} maxLength={MAX_REJECT_NOTES} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Rejection comments" />
      <p className="muted review-dialog__counter">{notes.length} / {MAX_REJECT_NOTES}</p>
      {touched && notes.trim() === '' && <p role="alert" className="review-dialog__error">Comments are required when rejecting a document.</p>}
      <label className="review-dialog__check">
        <input type="checkbox" checked={reExtract} onChange={(e) => setReExtract(e.target.checked)} />
        Request re-extraction
      </label>
      <p className="muted review-dialog__help">A new extraction (and later a new review) will be created.</p>
      {error && <p role="alert" className="review-dialog__error">{error}</p>}
      {dirtyCount > 0 && (
        <div role="alert" className="review-dialog__warning">
          <p>{dirtyCount} unsaved field change{dirtyCount === 1 ? '' : 's'} will not be sent with the rejection.</p>
          <p>Rejecting does not save your edits. Save the draft first if you want to keep them.</p>
          {onSaveDraft && (
            <button type="button" className="secondary-button" onClick={onSaveDraft} disabled={submitting || savingDraft}>
              {savingDraft ? 'Saving…' : 'Save Draft'}
            </button>
          )}
        </div>
      )}
    </DialogShell>
  );
}

export type ReviewerChoice = { id: string; displayName: string };

export function AssignReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  reviewers,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (reviewerId: string, comments: string) => void;
  submitting: boolean;
  reviewers: ReviewerChoice[];
  error?: string | null;
}) {
  const [reviewerId, setReviewerId] = useState<string>('');
  const [comments, setComments] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReviewerId(''); setComments(''); setTouched(false); } }, [open]);
  const invalid = reviewerId === '';

  return (
    <DialogShell
      open={open}
      header="Assign Review"
      label="Assign review"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="secondary-button" onClick={onClose} disabled={submitting}>Cancel</button>
          <button
            type="button"
            className="primary-button review-dialog__primary"
            disabled={submitting}
            onClick={() => { setTouched(true); if (!invalid) onSubmit(reviewerId, comments); }}
          >
            {submitting ? 'Assigning…' : 'Assign'}
          </button>
        </>
      )}
    >
      <label htmlFor="review-assign-reviewer">Reviewer *</label>
      <select
        id="review-assign-reviewer"
        className="review-dialog__select"
        value={reviewerId}
        onChange={(e) => { setReviewerId(e.target.value); setTouched(true); }}
      >
        <option value="">Select a reviewer</option>
        {reviewers.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
      </select>
      {touched && invalid && <p role="alert" className="review-dialog__error">A reviewer is required.</p>}
      <label htmlFor="review-assign-comments">Comments</label>
      <textarea id="review-assign-comments" className="e-input" rows={3} value={comments} onChange={(e) => setComments(e.target.value)} aria-label="Assignment comments" />
      {error && <p role="alert" className="review-dialog__error">{error}</p>}
    </DialogShell>
  );
}
