// S-004R Enterprise Review Workspace page (WP-CS004R-06), review mode.
// Lock D01/D05/D07: the legacy ReviewWorkspacePage (document mode) is PROTECTED and untouched;
// this is a NEW page composing the protected child components additively.
// Viewer: DocumentViewerPanel (A1 documentUrl exception). Fields: ExtractionFieldsGrid (read-only).

import type { ReviewSchemaNode, ReviewValidationIssue } from '../types/review';
import { useUnsavedChangesWarning } from '../hooks/useUnsavedChangesWarning';
import { approveAfterSave } from '../hooks/approveAfterSave';
import { ConfidenceText, MetadataText, formatDocumentType, resolveDocumentConfidence, formatLifecycleStatus, formatSchemaName } from '@/shared/metadata';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { AppPage } from '@/shared/components/Shell';
import { useReviewWorkspaceViewQuery } from '../queries/reviewWorkspaceView.queries';
import { useReviewLock } from '../hooks/useReviewLock';
import { useReviewDraftEditor } from '../hooks/useReviewDraftEditor';
import { useLiveRuleIssues } from '../hooks/useLiveRuleIssues';
import { useReviewOutcome } from '../hooks/useReviewOutcome';
import { useReviewAssignment } from '../hooks/useReviewAssignment';
import { newCorrelationId } from '../api/reviewHttpClient';
import { ApproveReviewDialog, RejectReviewDialog, AssignReviewDialog } from '../components/ReviewOutcomeDialogs';
import { ReviewActivityTimeline } from '../components/ReviewActivityTimeline';
import { ReviewAuditPanel } from '../components/ReviewAuditPanel';
import { ExtractionReviewPanel, resolveFieldStatus, type ReviewFieldCard } from '../components/ExtractionReviewPanel';
import { ReviewProgressWidget } from '../components/ReviewProgressWidget';
// HIDDEN (Integration module not complete): export UI is commented out, not removed. Re-enable together with the Integration module.
// import { ExportInformation } from '../fieldReview/ExportInformation';
import { liveReviewState, resolveWithAction } from '../fieldReview/fieldReview';
import { reviewableFields } from '../services/reviewFormModel';
import { COMPLETION_MESSAGES, PENDING_MESSAGES, outcomeErrorMessage, reviewQueueUrl, saveDraftNotice } from '../hooks/reviewCompletion';
import { ReviewLockBanner } from '../components/ReviewLockBanner';
import { usePermissions } from '../permissions/usePermissions';
import { toPermissionMessage } from '../permissions/permissionErrors';
import { reviewSessionActions } from '../store/reviewSessionSlice';
import { DocumentViewerPanel } from '../components/DocumentViewerPanel';
import { setSelectedField } from '../store/reviewWorkspaceSelectionSlice';

function ReviewWorkspaceSkeleton() {
  return (
    <div className="review-workspace__skeleton" role="status" aria-label="Loading review workspace">
      <p>Loading review workspace…</p>
      <div className="review-station-layout__split" aria-hidden="true">
        <div className="review-station-layout__viewer extraction-card--skeleton" />
        <div className="review-station-layout__extraction">
          {[0, 1, 2, 3].map((i) => <div key={i} className="extraction-card extraction-card--skeleton" />)}
        </div>
      </div>
    </div>
  );
}

function ReviewWorkspaceError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="review-workspace__error" role="alert">
      <p>{message}</p>
      <button type="button" className="review-workspace__retry" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

/**
 * Review-mode workspace: `/reviews/:reviewId/workspace`.
 * Field review with the protected viewer; locking (WP-07) and draft editing (WP-08).
 */
export function EnterpriseReviewWorkspacePage() {
  const { reviewId } = useParams<{ reviewId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queueUrl = reviewQueueUrl((location.state as { fromQueue?: string } | null)?.fromQueue);
  const dispatch = useAppDispatch();
  const { canRead } = usePermissions();

  const selectedField = useAppSelector((state) => state.reviewWorkspaceSelection?.selectedField ?? null);
  const query = useReviewWorkspaceViewQuery(reviewId);
  const data = query.data;
  const { canWork, canOverride } = usePermissions();
  // §12.1: acquisition on open for canWork + non-terminal review; §12.5/12.6 handled inside.
  const draft = useReviewDraftEditor(reviewId);
  useUnsavedChangesWarning(draft.dirtyFieldIds.length > 0);
  // Rules re-run when the reviewer finishes a value (blur or Enter), not on every keystroke.
  const [committedValues, setCommittedValues] = useState<Record<string, string | null>>({});
  const latestValues = useRef(draft.draftValues);
  latestValues.current = draft.draftValues;
  useEffect(() => { if (Object.keys(draft.draftValues).length === 0) setCommittedValues((c) => (Object.keys(c).length ? {} : c)); }, [draft.draftValues]);
  const liveIssues = useLiveRuleIssues(reviewId, committedValues, draft.canEdit);
  const outcome = useReviewOutcome(reviewId);
  const assignment = useReviewAssignment(reviewId);
  const [mobileTab, setMobileTab] = useState<'viewer' | 'extraction' | 'history'>('viewer');
  const [outcomeDialog, setOutcomeDialog] = useState<'approve' | 'reject' | 'assign' | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);
  // The rowVersion a Save Draft inside the Reject dialog returned. The reloaded workspace carries it a moment later;
  // until then the reject must use this one or the server answers 409 (stale rowVersion).
  const [savedRowVersion, setSavedRowVersion] = useState<string | null>(null);
  const [savingFromReject, setSavingFromReject] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  // Rule failures the server found at approval (it re-checks every rule on the values being approved).
  const [serverRuleIssues, setServerRuleIssues] = useState<ReviewValidationIssue[]>([]);
  const [saveNotice, setSaveNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Approve / Reject finished: tell the reviewer and return to the Review Queue so they can take the next item.
  const finishOutcome = (kind: 'approved' | 'rejected') => {
    setOutcomeDialog(null);
    navigate(queueUrl, { replace: true, state: { notice: { tone: 'success', message: COMPLETION_MESSAGES[kind] } } });
  };
  const lock = useReviewLock({
    reviewId: reviewId ?? '',
    reviewStatus: data?.review.reviewStatus,
    canWork,
    initialLock: data?.review.lock ?? null,
    onAcquired: () => { // §12.1 step 3: pick up the new rowVersion / lock / status
      void query.refetch().then((result) => {
        // The lock bumps rowVersion; the session copy (used by Save Draft) was seeded once, so refresh it here.
        if (result.data) dispatch(reviewSessionActions.sessionStarted({ reviewId: result.data.review.reviewId, rowVersion: result.data.rowVersion }));
      });
    },
  });

  // Seed/refresh the session slice with the workspace rowVersion (Lock §12).
  // Seeds SYNCHRONOUSLY on data arrival (ref-guarded), BEFORE the lock hook's effect can
  // dispatch lockAcquired — otherwise the first sessionStarted reset would clobber the
  // just-acquired lock (found by WP-05..07 feature validation).
  const seededReviewIdRef = useRef<string | null>(null);
  if (data && seededReviewIdRef.current !== data.review.reviewId) {
    seededReviewIdRef.current = data.review.reviewId;
    dispatch(reviewSessionActions.sessionStarted({ reviewId: data.review.reviewId, rowVersion: data.rowVersion }));
  }

  // Read gate: §9.4 permission handling surfaces at page level too.
  const permissionMessage = canRead ? null : toPermissionMessage({ status: 403 }, 'openWorkspace');

  if (!reviewId) {
    return <ReviewWorkspaceError message="Review id is missing." onRetry={() => navigate(-1)} />;
  }

  if (permissionMessage) {
    return <ReviewWorkspaceError message={permissionMessage} onRetry={() => navigate(-1)} />;
  }

  if (query.isLoading) {
    return <ReviewWorkspaceSkeleton />;
  }

  if (query.isError) {
    return (
      <ReviewWorkspaceError
        message={toPermissionMessage(query.error, 'openWorkspace')}
        onRetry={() => query.refetch()}
      />
    );
  }



  if (!data) {
    return <ReviewWorkspaceSkeleton />;
  }

  // Show what the reviewer typed over the server value, and mark those fields as modified.
  // Only the schema's fields are reviewed and highlighted on the document (FR-7D.3); the server already sends only those.
  const fieldCards: ReviewFieldCard[] = reviewableFields(data.fields, data.structure).map((field) => (
    field.fieldId in draft.draftValues
      ? { ...field, fieldValue: draft.draftValues[field.fieldId], isDirty: true }
      : { ...field, reviewStatus: resolveWithAction(resolveFieldStatus(field), draft.resolvedActions[field.fieldId]) }
  ));
  // Unsaved edits are re-checked on the server; otherwise the workspace's own result applies.
  const ruleIssues = liveIssues ?? data.issues;
  const coordinateUnit = data.viewer.coordinateUnit;
  // Progress follows what the reviewer sees: unsaved Edit / Validate actions count as resolved.
  const { progress, gate, unresolvedLowConfidence } = liveReviewState(
    fieldCards.map((card) => ({ fieldId: card.fieldId, confidencePct: card.confidencePct, status: resolveFieldStatus(card) })),
    draft.resolvedActions,
  );

  const onFieldSelected = (field: ReviewFieldCard) => {
    const loc = field.locationMetadata;
    // Overlay renders percentages; only normalized coordinates can be converted without page size.
    const canHighlight = Boolean(loc) && coordinateUnit === 'normalized';
    dispatch(setSelectedField({
      fieldId: field.fieldId,
      fieldName: field.fieldName,
      fieldValue: field.fieldValue ?? '',
      confidence: field.confidencePct,
      pageNumber: loc?.pageNumber ?? field.pageNumber ?? 1,
      validationStatus: field.validationStatusLabel.replace(/ /g, '') as never,
      locationMetadata: loc && canHighlight
        ? { type: 'BoundingBox', pageNumber: loc.pageNumber, left: loc.x * 100, top: loc.y * 100, width: loc.width * 100, height: loc.height * 100, units: 'Percent' }
        : null,
    }));
  };

  const statusText = data.review.reviewStatus.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  // The workspace response predates lock acquisition, so prefer the live lock for the header.
  const lockedBy = lock.lock?.lockedByName ?? data.review.lock?.lockedByName ?? '—';

  return (
    <AppPage>
      <div className="review-workspace review-workspace--review-mode review-station-layout">
        <ReviewLockBanner
          banner={lock.banner}
          onRetry={lock.reacquire}
          onReturnToQueue={() => navigate(queueUrl)}
          onRefresh={() => query.refetch()}
        />

        <header className="review-station-layout__header">
          <div className="review-station-layout__title">
            <button type="button" className="review-station-layout__back" onClick={() => navigate(queueUrl)}>
              ← Back to Review Queue
            </button>
            <h1 className="review-station-layout__name" title={data.review.documentName}>{data.review.documentName}</h1>
            <p className="review-workspace__meta">
              <span>Status: {statusText}</span>
              <span>Assignee: {data.review.assignedToName ?? 'Unassigned'}</span>
              <span>Locked By: {lockedBy}</span>
              <span>Last Updated: {new Date(data.review.updatedAt).toLocaleString()}</span>
            </p>
            <p className="review-workspace__meta" role="group" aria-label="Document metadata">
              <span>Type: <MetadataText value={formatDocumentType(data.review.documentType)} missingLabel="Document type not available" /></span>
              <span>Schema: <MetadataText value={formatSchemaName(data.review.schemaName)} missingLabel="Schema name not available" /></span>
              <span>Classification confidence: <ConfidenceText value={resolveDocumentConfidence(data.review.classificationConfidence, undefined, data.summary.overallConfidence)} /></span>
              <span>Document status: <MetadataText value={formatLifecycleStatus(data.review.documentStatus)} missingLabel="Document status not available" /></span>
            </p>
            {assignment.limitationNotice && <span role="note" className="muted">{assignment.limitationNotice}</span>}
          </div>
          <div className="review-station-layout__actions" role="toolbar" aria-label="Review actions">
            {outcome.submitting ? <span role="status" className="muted">{outcomeDialog === 'reject' ? PENDING_MESSAGES.rejected : PENDING_MESSAGES.approved}</span> : null}
            {draft.canEdit && (
              <button type="button" className="secondary-button" disabled={draft.saving || outcome.submitting || draft.dirtyFieldIds.length === 0} onClick={() => { setSaveNotice(null); void draft.save().then((outcome) => setSaveNotice(saveDraftNotice(outcome))); }}>
                {draft.saving ? 'Saving…' : 'Save Draft'}
              </button>
            )}
            {outcome.canAct && (
              <button
                type="button"
                className="primary-button"
                disabled={!gate.canApprove || outcome.submitting}
                title={gate.canApprove ? undefined : gate.message}
                onClick={async () => {
                  setApproveError(null);
                  const result = await approveAfterSave({
                    dirtyCount: draft.dirtyFieldIds.length,
                    rowVersion: data.rowVersion,
                    save: draft.save,
                    approve: (rowVersion) => outcome.submitApprove({
                      rowVersion,
                      modifiedFields: [],
                      correlationId: newCorrelationId(),
                    }),
                  });
                  if (result.kind === 'save-failed') return;
                  if (result.outcome?.kind === 'approved') { finishOutcome('approved'); return; }
                  const msg = outcomeErrorMessage(result.outcome, 'approved')
                    ?? (result.outcome === null ? 'You need to hold the review lock to approve it.' : null);
                  if (msg) setSaveNotice({ tone: 'error', text: msg });
                }}
              >
                {outcome.submitting ? 'Approving…' : 'Approve'}
              </button>
            )}
            {outcome.canAct && <button type="button" className="secondary-button" disabled={outcome.submitting} onClick={() => { setRejectError(null); setSavedRowVersion(null); setOutcomeDialog('reject'); }}>Reject</button>}
            {assignment.canAssign && <button type="button" className="secondary-button" disabled={outcome.submitting} onClick={() => { setAssignError(null); setOutcomeDialog('assign'); }}>Assign</button>}
          </div>
        </header>
        {saveNotice ? <p role={saveNotice.tone === 'error' ? 'alert' : 'status'} className={`review-save-notice review-save-notice--${saveNotice.tone}`}>{saveNotice.text}</p> : null}

        <div className="review-station-layout__tabs" role="tablist" aria-label="Review workspace sections">
          {(['viewer', 'extraction', 'history'] as const).map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={mobileTab === tab}
              className={`review-station-layout__tab${mobileTab === tab ? ' review-station-layout__tab--active' : ''}`}
              onClick={() => setMobileTab(tab)}>
              {tab === 'viewer' ? 'Viewer' : tab === 'extraction' ? 'Extraction' : 'History'}
            </button>
          ))}
        </div>

        <div className={`review-station-layout__split review-station-layout__split--${mobileTab}`}>
          <section className="review-station-layout__viewer" aria-label="Document viewer">
            <DocumentViewerPanel
              documentId={data.review.documentId}
              documentName={data.review.documentName}
              selectedField={selectedField}
              documentUrl={data.viewer.documentUrl}
              fields={fieldCards.map((card) => {
                const isTableNode = (nodes: ReviewSchemaNode[], path?: string | null): boolean =>
                  Boolean(path) && nodes.some((n) => (n.kind === 'table' && n.path === path) || isTableNode(n.children, path));
                return {
                  ...card,
                  isTable: Boolean(card.rowIndex == null && isTableNode(data.structure, card.schemaPath)),
                  reviewStatus: resolveFieldStatus(card),
                };
              })}
              coordinateUnit={coordinateUnit}
              onFieldSelect={(id) => {
                const f = fieldCards.find((c) => c.fieldId === id);
                if (f) onFieldSelected(f);
              }}
              isDocumentContentLoading={query.isFetching && !data}
              documentContentError={null}
            />
          </section>
          <aside className="review-station-layout__extraction" aria-label="Extraction review">
            <ReviewProgressWidget progress={progress} gate={gate} />
            <ExtractionReviewPanel
              fields={fieldCards}
              selectedFieldId={selectedField?.fieldId}
              editable={draft.canEdit}
              saving={draft.saving}
              fieldErrors={draft.fieldErrors}
              onSelect={onFieldSelected}
              onChange={(field, value) => draft.setFieldValue(field.fieldId, field.fieldName, value)}
              onCommit={() => setCommittedValues({ ...latestValues.current })}
              onValidate={(field) => draft.validateField(field.fieldId, field.fieldValue)}
              onReopen={(field) => { if (draft.pendingActions[field.fieldId] === 'Validate') draft.clearDirty(field.fieldId); }}
              onAddRow={(tablePath) => { setSaveNotice(null); void draft.save([{ operation: 'Add', tablePath }]).then((result) => setSaveNotice(saveDraftNotice(result))); }}
              onDeleteRow={(tablePath, rowIndex, position) => {
                if (!window.confirm(`Delete row ${position}? This removes the row from the review.`)) return;
                setSaveNotice(null);
                void draft.save([{ operation: 'Delete', tablePath, rowIndex }]).then((result) => setSaveNotice(saveDraftNotice(result)));
              }}
              structure={data.structure}
              issues={ruleIssues}
              highlightFailedFields={data.highlightFailedFields}
            />
          </aside>
        </div>

        <div className={`review-station-layout__history review-station-layout__history--${mobileTab}`}>
        {/* HIDDEN (Integration module not complete): <ExportInformation info={data.review} /> */}
        <ReviewAuditPanel reviewId={data.review.reviewId} />
        <ReviewActivityTimeline documentId={data.review.documentId} lifecycleStage={statusText} />
        </div>

        {/* === Phase 2 - Rules Approval Validation (Reserved for future release) === */}
        {/* <ApproveReviewDialog
          open={outcomeDialog === 'approve'}
          onClose={() => setOutcomeDialog(null)}
          submitting={outcome.submitting}
          dirtyCount={draft.dirtyFieldIds.length}
          documentName={data.review.documentName}
          reviewStatus={statusText}
          summary={{
            totalFields: data.fields.length,
            validatedFields: progress.validated,
            autoAcceptedFields: progress.autoAccepted,
            correctedFields: progress.corrected,
            needsReviewFields: progress.needsReview,
            completePct: progress.completePct,
            modifiedFields: Math.max(data.summary.modifiedFields, draft.dirtyFieldIds.length),
            // Low confidence that is still unresolved: a field the reviewer corrected or validated no longer counts.
            lowConfidenceFields: unresolvedLowConfidence,
            // Same live source as the Approve button. The server's saved issueCount is stale until the draft is saved
            // and the workspace reloads (issueCount = fields needing review, spec 8.4); the server still re-checks on approve.
            validationIssues: progress.needsReview,
          }}
          blockingErrors={Object.entries(draft.fieldErrors).map(([id, msg]) => `${data.fields.find((f) => f.fieldId === id)?.fieldName ?? id}: ${msg}`)}
          error={approveError}
          ruleIssues={[...ruleIssues, ...serverRuleIssues.filter((s) => !ruleIssues.some((i) => i.ruleId === s.ruleId && i.fieldName === s.fieldName))]}
          canOverride={canOverride}
          onSubmit={async (comments, overrideReason) => {
            setApproveError(null);
            const result = await approveAfterSave({
              dirtyCount: draft.dirtyFieldIds.length,
              rowVersion: data.rowVersion,
              save: draft.save,
              approve: (rowVersion) => outcome.submitApprove({
                rowVersion,
                modifiedFields: [],
                notes: comments || undefined,
                overrideReason,
                correlationId: newCorrelationId(),
              }),
            });
            if (result.kind === 'save-failed') {
              if (result.save?.kind === 'validation') setOutcomeDialog(null);
              return;
            }
            if (result.outcome?.kind === 'approved') { finishOutcome('approved'); return; }
            // The server's own message (e.g. unresolved review fields) stays in the dialog; 422 field errors also close it
            // so the rows show their markers.
            if (result.outcome?.kind === 'validation' && result.outcome.ruleIssues?.length) setServerRuleIssues(result.outcome.ruleIssues as ReviewValidationIssue[]);
            if (result.outcome?.kind === 'validation' && result.outcome.fieldErrors.length > 0) setOutcomeDialog(null);
            setApproveError(outcomeErrorMessage(result.outcome, 'approved')
              ?? (result.outcome === null ? 'You need to hold the review lock to approve it.' : null));
          }}
        /> */}
        {/* === End Phase 2 - Rules Approval Validation === */}
        <AssignReviewDialog
          open={outcomeDialog === 'assign'}
          onClose={() => setOutcomeDialog(null)}
          submitting={assignment.submitting}
          reviewers={assignment.selfReviewer ? [{ id: assignment.selfReviewer.id, displayName: assignment.selfReviewer.displayName }] : []}
          error={assignError}
          onSubmit={async (reviewerId) => {
            const result = reviewerId === assignment.selfReviewer?.id
              ? await assignment.assignToMe()
              : await assignment.reassignToOther(reviewerId, '');
            if (result?.kind === 'assigned') { setOutcomeDialog(null); return; }
            setAssignError(result?.kind === 'validation' ? result.message
              : result?.kind === 'conflict' ? 'This review changed. Refresh and try again.'
                : result?.kind === 'forbidden' ? 'You do not have permission to assign this review.'
                  : 'Unable to assign this review.');
          }}
        />
        <RejectReviewDialog
          open={outcomeDialog === 'reject'}
          onClose={() => { setSavedRowVersion(null); setOutcomeDialog(null); }}
          submitting={outcome.submitting}
          dirtyCount={draft.dirtyFieldIds.length}
          documentName={data.review.documentName}
          error={rejectError}
          savingDraft={savingFromReject}
          onSaveDraft={async () => {
            setRejectError(null);
            setSavingFromReject(true);
            try {
              const saved = await draft.save();
              if (saved?.kind === 'saved') { setSavedRowVersion(saved.rowVersion || null); return; }
              const notice = saveDraftNotice(saved);
              setRejectError(notice?.text ?? 'Draft not saved. Try again.');
            } finally {
              setSavingFromReject(false);
            }
          }}
          onSubmit={async (reason, notes, requiresReExtraction) => {
            setRejectError(null);
            const result = await outcome.submitReject({
              reason,
              notes,
              requiresReExtraction,
              rowVersion: savedRowVersion ?? data.rowVersion,
              correlationId: newCorrelationId(),
            });
            if (result?.kind === 'rejected') { finishOutcome('rejected'); return; }
            // Anything else keeps the dialog open and shows the server's own message.
            setRejectError(outcomeErrorMessage(result, 'rejected')
              ?? (result === null ? 'You need to hold the review lock to reject it.' : null));
          }}
        />
      </div>
    </AppPage>
  );
}
