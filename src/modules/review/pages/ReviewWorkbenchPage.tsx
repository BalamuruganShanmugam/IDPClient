import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buildDocumentExtractionRoute, buildDocumentViewerRoute } from '@/modules/document-repository/routes';
import { useDocumentExtractionQuery } from '@/modules/extraction/extraction.queries';
import { useDocumentWorkspaceQuery } from '@/modules/document-repository/documentWorkspace.queries';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';
import { Badge, DialogComponent, GridComponent, TextBoxComponent } from '@/shared/components/SyncfusionWrappers';
import { AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { createReviewAuditEntry, buildReviewDraft, summarizeReviewFields, validateReviewField, validateReviewFields } from '../review.validation';

function formatDate(value?: string) {
  if (!value) {
    return 'Unavailable';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function reviewTone(status: 'Valid' | 'Warning' | 'Error') {
  if (status === 'Valid') {
    return 'success';
  }

  if (status === 'Warning') {
    return 'warning';
  }

  return 'danger';
}

export function ReviewWorkbenchPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const workspaceQuery = useDocumentWorkspaceQuery(documentId);
  const extractionQuery = useDocumentExtractionQuery(documentId);
  const [draft, setDraft] = useState<ReturnType<typeof buildReviewDraft> | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const initialSnapshotRef = useRef('');

  const seededReview = useMemo(() => {
    if (!workspaceQuery.data) {
      return null;
    }

    const review = buildReviewDraft(workspaceQuery.data, extractionQuery.data);
    return {
      ...review,
      fields: validateReviewFields(review.fields).fields,
    };
  }, [workspaceQuery.data, extractionQuery.data]);

  useEffect(() => {
    if (!seededReview) {
      return;
    }

    if (draft?.documentId === seededReview.documentId) {
      return;
    }

    setDraft(seededReview);
    setReviewerNotes(seededReview.reviewerNotes ?? '');
    setRejectReason(seededReview.rejectionReason ?? '');
    setRejectError('');
    setStatusMessage('');
    initialSnapshotRef.current = JSON.stringify({
      documentId: seededReview.documentId,
      reviewerNotes: seededReview.reviewerNotes ?? '',
      rejectionReason: seededReview.rejectionReason ?? '',
      fields: seededReview.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: seededReview.reviewStatus,
    });
  }, [draft?.documentId, seededReview]);

  useEffect(() => {
    if (!draft) {
      return undefined;
    }

    const beforeUnload = (event: BeforeUnloadEvent) => {
      const signature = JSON.stringify({
        documentId: draft.documentId,
        reviewerNotes,
        rejectionReason: rejectReason,
        fields: draft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
        reviewStatus: draft.reviewStatus,
      });

      if (signature !== initialSnapshotRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [draft, rejectReason, reviewerNotes]);

  const validationSummary = useMemo(() => (draft ? summarizeReviewFields(draft.fields) : null), [draft]);
  const isDirty = useMemo(() => {
    if (!draft) {
      return false;
    }

    const signature = JSON.stringify({
      documentId: draft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: draft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: draft.reviewStatus,
    });

    return signature !== initialSnapshotRef.current;
  }, [draft, rejectReason, reviewerNotes]);

  if (!documentId) {
    return <ErrorState title="Review workspace unavailable" description="A document identifier is required to open the review workspace." />;
  }

  if (workspaceQuery.isError) {
    const message = workspaceQuery.error instanceof Error ? workspaceQuery.error.message : 'Unable to load the review workspace.';
    return <ErrorState title="Review workspace unavailable" description={message} />;
  }

  if (workspaceQuery.isPending || !seededReview) {
    return <LoadingState title="Loading review workspace" description="Fetching document context and review data." />;
  }

  const activeReview = draft ?? seededReview;
  const summary = validationSummary ?? summarizeReviewFields(activeReview.fields);
  const isFinalized = activeReview.reviewStatus === 'Approved' || activeReview.reviewStatus === 'Rejected';
  const canApprove = !summary.hasBlockingIssues && !isFinalized;
  const overallTone = summary.overallStatus === 'Missing' ? 'danger' : reviewTone(summary.overallStatus);
  const extractionUnavailable = extractionQuery.isError && !extractionQuery.data;

  function updateField(fieldName: string, value: string) {
    setDraft((current) => {
      if (!current || isFinalized) {
        return current;
      }

      const nextFields = current.fields.map((field) => (
        field.fieldName === fieldName
          ? validateReviewField({ ...field, fieldValue: value })
          : field
      ));

      return {
        ...current,
        fields: validateReviewFields(nextFields).fields,
      };
    });
  }

  function saveDraft() {
    if (!draft) {
      return;
    }

    const savedDraft = {
      ...draft,
      reviewStatus: 'Draft saved',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      auditTrail: [
        createReviewAuditEntry('Draft saved', 'Current reviewer', 'Draft', 'Draft review values were saved.'),
        ...draft.auditTrail,
      ],
    };

    setDraft(savedDraft);
    setStatusMessage('Draft saved successfully.');
    initialSnapshotRef.current = JSON.stringify({
      documentId: savedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: savedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: savedDraft.reviewStatus,
    });
  }

  function approveDocument() {
    if (!draft || !canApprove) {
      return;
    }

    const approvedDraft = {
      ...draft,
      documentStatus: 'Completed',
      currentStage: 'Workflow / Approval',
      reviewStatus: 'Approved',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      auditTrail: [
        createReviewAuditEntry('Document approved', 'Current reviewer', 'Approved', 'The review was approved.'),
        ...draft.auditTrail,
      ],
    };

    setDraft(approvedDraft);
    setStatusMessage('Document approved.');
    initialSnapshotRef.current = JSON.stringify({
      documentId: approvedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: approvedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: approvedDraft.reviewStatus,
    });
  }

  function openRejectDialog() {
    setRejectError('');
    setIsRejectDialogOpen(true);
  }

  function confirmReject() {
    if (!draft) {
      return;
    }

    if (!rejectReason.trim()) {
      setRejectError('A rejection reason is required.');
      return;
    }

    const rejectedDraft = {
      ...draft,
      documentStatus: 'Review Required',
      currentStage: 'Review Workbench',
      reviewStatus: 'Rejected',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      rejectionReason: rejectReason.trim(),
      auditTrail: [
        createReviewAuditEntry('Document rejected', 'Current reviewer', 'Rejected', rejectReason.trim()),
        ...draft.auditTrail,
      ],
    };

    setDraft(rejectedDraft);
    setStatusMessage('Document rejected.');
    setIsRejectDialogOpen(false);
    initialSnapshotRef.current = JSON.stringify({
      documentId: rejectedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectedDraft.rejectionReason ?? '',
      fields: rejectedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: rejectedDraft.reviewStatus,
    });
  }

  return (
    <AppPage>
      <div>
        <DocumentPipelineRail currentStage={activeReview.currentStage} />

        <div className="document-viewer review-workspace">
          <div className="document-viewer__header review-workspace__header">
            <div>
              <p className="eyebrow">Review and validation</p>
              <h1>{activeReview.documentName}</h1>
              <p className="muted">
                Document {activeReview.documentId} · {activeReview.documentType} · {activeReview.documentStatus}
              </p>
            </div>
            <div className="document-viewer__header-actions">
              <Badge tone={overallTone}>{summary.overallStatus}</Badge>
              <Badge tone={summary.hasBlockingIssues ? 'danger' : 'warning'}>
                {summary.errorCount + summary.missingCount} blocking
              </Badge>
              <Badge tone="neutral">{summary.warningCount} warnings</Badge>
              <Link className="button secondary" to={buildDocumentViewerRoute(activeReview.documentId)}>Open viewer</Link>
              <Link className="button secondary" to={buildDocumentExtractionRoute(activeReview.documentId)}>Back to extraction</Link>
            </div>
          </div>

          {extractionUnavailable ? (
            <div className="panel card" style={{ marginBottom: 16 }}>
              <EmptyState title="Extraction data unavailable" description="The review workspace loaded using document context while extraction data was unavailable." />
            </div>
          ) : null}

          {statusMessage ? (
            <div className="panel card" style={{ marginBottom: 16 }}>
              <strong>{statusMessage}</strong>
            </div>
          ) : null}

          <div className="review-workbench review-workspace__layout">
            <section className="pane card review-workspace__pane">
              <h3>Document context</h3>
              <div className="field-grid" style={{ marginBottom: 16 }}>
                <div className="field-row">
                  <strong>Stage</strong>
                  <span>{activeReview.currentStage}</span>
                </div>
                <div className="field-row">
                  <strong>Progress</strong>
                  <span>{activeReview.progress}%</span>
                </div>
                <div className="field-row">
                  <strong>Confidence</strong>
                  <span>{activeReview.overallConfidence}%</span>
                </div>
                <div className="field-row">
                  <strong>Last reviewed</strong>
                  <span>{formatDate(activeReview.lastReviewedAt)}</span>
                </div>
                <div className="field-row">
                  <strong>Reviewer</strong>
                  <span>{activeReview.lastReviewedBy ?? 'Unassigned'}</span>
                </div>
                <div className="field-row">
                  <strong>Notes</strong>
                  <span>{activeReview.reviewerNotes ?? 'No reviewer notes yet.'}</span>
                </div>
              </div>

              <h3>Audit trail</h3>
              <div className="queue-list">
                {activeReview.auditTrail.map((entry) => (
                  <div className="queue-item" key={`${entry.action}-${entry.at}`}>
                    <strong>{entry.action}</strong>
                    <div className="muted">{entry.actor} · {formatDate(entry.at)}</div>
                    {entry.note ? <div>{entry.note}</div> : null}
                  </div>
                ))}
              </div>
            </section>

            <section className="pane card review-workspace__pane review-workspace__pane--fields">
              <h3>Field review</h3>
              <GridComponent>
                <div className="field-grid">
                  {activeReview.fields.map((field) => (
                    <div className="field-row review-field-row" key={field.fieldName} style={{ alignItems: 'flex-start' }}>
                      <div style={{ display: 'grid', gap: 4, minWidth: 220 }}>
                        <strong>{field.fieldName}</strong>
                        <span className="muted">Original: {field.originalValue || '—'}</span>
                        <span className="muted">Page {field.pageNumber ?? 1}{field.boundingBoxReference ? ` · ${field.boundingBoxReference}` : ''}</span>
                        <Badge tone={reviewTone(field.validationStatus === 'Missing' || field.validationStatus === 'Error' ? 'Error' : field.validationStatus === 'Warning' ? 'Warning' : 'Valid')}>
                          {field.validationStatus}
                        </Badge>
                      </div>

                      <div style={{ flex: 1, display: 'grid', gap: 8 }}>
                        <label>
                          <span className="muted">Edited value</span>
                          <TextBoxComponent
                            value={field.fieldValue}
                            onChange={(event) => updateField(field.fieldName, event.currentTarget.value)}
                            disabled={isFinalized || field.editable === false}
                            aria-label={field.fieldName}
                          />
                        </label>
                        <div className="muted">Confidence: {field.confidence}%</div>
                        {field.validationMessage ? <div className={field.validationStatus === 'Error' || field.validationStatus === 'Missing' ? 'error-text' : 'muted'}>{field.validationMessage}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </GridComponent>
            </section>

            <section className="pane card review-workspace__pane">
              <h3>Workflow actions</h3>
              <div className="field-grid" style={{ marginBottom: 16 }}>
                <div className="field-row">
                  <strong>Draft state</strong>
                  <span>{activeReview.reviewStatus}</span>
                </div>
                <div className="field-row">
                  <strong>Dirty</strong>
                  <span>{isDirty ? 'Unsaved changes' : 'Saved'}</span>
                </div>
                <div className="field-row">
                  <strong>Blocking issues</strong>
                  <span>{summary.errorCount + summary.missingCount}</span>
                </div>
              </div>

              <label style={{ display: 'grid', gap: 8 }}>
                <span className="muted">Reviewer notes</span>
                <textarea
                  className="sf-textbox"
                  rows={5}
                  value={reviewerNotes}
                  onChange={(event) => setReviewerNotes(event.currentTarget.value)}
                  disabled={isFinalized}
                  placeholder="Capture any reviewer notes before saving or approving"
                />
              </label>

              <div className="review-actions" style={{ marginTop: 16 }}>
                <button type="button" className="button secondary" onClick={saveDraft} disabled={isFinalized}>
                  Save draft
                </button>
                <button type="button" className="button primary" onClick={approveDocument} disabled={!canApprove}>
                  Approve
                </button>
                <button type="button" className="button secondary" onClick={openRejectDialog} disabled={isFinalized}>
                  Reject
                </button>
              </div>

              <div className="panel card" style={{ marginTop: 16 }}>
                <div className="muted">Validation summary</div>
                <div className="queue-list" style={{ marginTop: 10 }}>
                  <div className="queue-item">
                    <strong>{summary.validCount} valid</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.warningCount} warnings</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.errorCount} errors</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.missingCount} missing</strong>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {isRejectDialogOpen ? (
          <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(11, 17, 32, 0.42)', display: 'grid', placeItems: 'center', padding: 16 }}>
            <DialogComponent>
              <div style={{ display: 'grid', gap: 12, minWidth: 320, maxWidth: 520 }}>
                <h3 style={{ marginTop: 0 }}>Reject document</h3>
                <p className="muted">Provide a rejection reason to document why the review cannot proceed.</p>
                <textarea
                  className="sf-textbox"
                  rows={4}
                  value={rejectReason}
                  onChange={(event) => {
                    setRejectReason(event.currentTarget.value);
                    setRejectError('');
                  }}
                  placeholder="Enter the rejection reason"
                />
                {rejectError ? <div className="error-text" role="alert">{rejectError}</div> : null}
                <div className="review-actions" style={{ marginTop: 0 }}>
                  <button type="button" className="button primary" onClick={confirmReject}>
                    Confirm reject
                  </button>
                  <button type="button" className="button secondary" onClick={() => setIsRejectDialogOpen(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            </DialogComponent>
          </div>
        ) : null}
      </div>
    </AppPage>
  );
}
