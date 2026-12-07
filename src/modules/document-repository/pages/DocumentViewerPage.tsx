import { describeExtractionError } from '@/modules/extraction/describeExtractionError';
import { confidenceToPercent, resolveDocumentConfidence, formatConfidence, formatSchemaName } from '@/shared/metadata';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LifecycleSummary, LifecycleTimelineSidebar, buildLifecycleSteps, type LifecycleStageDetail } from '@/shared/components/lifecycle';
import { DocumentHistoryPanel, useDocumentHistory, type DocumentHistoryEvent } from '@/features/history';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { compactKey, isActiveLifecycleState, toLifecycleState } from '@/models/LifecycleState';
import { mockUser } from '@/services/mockData';
import { resolveReviewIdForDocument } from '@/features/review-workspace/api/resolveReviewForDocument';
import { StatusBadge } from '@/features/document-status';
import { AppRoutes } from '@/app/routing/RouteConstants';
import type { DocumentWorkspaceDto, ExtractedFieldDto } from '@/features/documents/models';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { useDocumentExtractionQuery } from '@/modules/extraction/extraction.queries';
import { useDocumentWorkspaceQuery } from '@/modules/document-repository/documentWorkspace.queries';
import { RepositoryApi } from '@/services/document.service';

import { buildUniqueFieldIds, formatDate, normalizeWorkspaceDocument, uploaderLabel, useDocumentDownload } from './viewer/documentWorkspaceHelpers';
import { groupTableFields } from './viewer/groupTableFields';
import { FieldTableView } from './viewer/FieldTableView';
import { ExportDataMenu } from './viewer/ExportDataMenu';
import { ViewerSkeleton } from './viewer/ViewerSkeleton';
import { PdfViewerSurface, getPdfViewer, resolveFieldLocation, useDocumentAvailability, type AnnotatedField, type FieldLocation } from './viewer/PdfViewerSurface';
import { navigateToPage } from '@/features/review-workspace/services/DocumentNavigationService';
import { useHasPermission } from '@/app/access/SectionGuard';
import { ReprocessDialog, describeReprocessResult } from '@/features/documents/reprocess/ReprocessDialog';
import { DocumentRowAction } from '@/features/documents/reprocess/DocumentRowAction';
import { useExportStatusMap } from '@/features/review-workspace/fieldReview/useExportStatusMap';
import { toExportStatus } from '@/features/review-workspace/fieldReview/exportStatus';
import { reprocessingTitle, useReprocessingDocuments } from '@/features/schema-management/workspace/components/ReprocessingStatus';

type ExtractionFieldRow = ExtractedFieldDto & { id: string; location: FieldLocation | null };

type MobileTab = 'viewer' | 'extraction' | 'timeline';


function confidenceTone(confidence: number) {
  if (confidence >= 90) {
    return 'success';
  }

  if (confidence >= 70) {
    return 'warning';
  }

  return 'danger';
}

export function DocumentWorkspacePage() {
  const { documentId } = useParams<{ documentId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('viewer');
  const [openingReview, setOpeningReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  // Manual reprocess (classify again against the current schemas); not offered for approved or processing documents.
  const [reprocessOpen, setReprocessOpen] = useState(false);
  const canClassify = useHasPermission('Documents.Classify');
  // A document sent back for processing still has its previous fields; it shows "Reprocessing" until the new run finishes.
  const reprocessingDocuments = useReprocessingDocuments();
  const reprocessing = reprocessingDocuments.find((d) => d.documentId === documentId);
  // Same single action as the Documents list row: Reprocess, or Retry Export when the export failed.
  const exportStatuses = useExportStatusMap();
  const [fieldSearch, setFieldSearch] = useState('');
  const queryClient = useQueryClient();
  const workspaceQuery = useDocumentWorkspaceQuery(documentId);
  // The app signs in with the mock session today; swap this for the auth user when real login lands.
  const currentUserId = mockUser.userId;
  const currentUserName = mockUser.userName;
  const extractionQuery = useDocumentExtractionQuery(documentId);
  const [selectedFieldId, setSelectedFieldId] = useState<string | undefined>();

  const workspace = normalizeWorkspaceDocument(workspaceQuery.data, documentId ?? '');
  const extraction = extractionQuery.data;
  const extractionPending = Boolean(workspace) && !extraction && isActiveLifecycleState(toLifecycleState(workspace?.status ?? workspace?.documentStatus));
  const wasExtractionPending = useRef(false);
  const refetchExtraction = extractionQuery.refetch;
  useEffect(() => {
    // Processing finished: fetch the extraction that did not exist (404) while the document was in flight.
    if (wasExtractionPending.current && !extractionPending) void refetchExtraction();
    wasExtractionPending.current = extractionPending;
  }, [extractionPending, refetchExtraction]);
  // A reprocess replaces existing fields, so they are fetched again when the document leaves processing.
  const processingNow = Boolean(workspace) && isActiveLifecycleState(toLifecycleState(workspace?.status ?? workspace?.documentStatus));
  const wasProcessing = useRef(false);
  useEffect(() => {
    if (wasProcessing.current && !processingNow) void refetchExtraction();
    wasProcessing.current = processingNow;
  }, [processingNow, refetchExtraction]);

  useEffect(() => {
    if (!extraction?.fields?.length) {
      setSelectedFieldId(undefined);
      return;
    }

    const ids = buildUniqueFieldIds(extraction.fields);
    setSelectedFieldId((current) => (current && ids.includes(current) ? current : ids[0]));
  }, [extraction?.fields]);

  const fieldRows = useMemo<ExtractionFieldRow[]>(() => {
    const fields = extraction?.fields ?? [];
    const ids = buildUniqueFieldIds(fields);
    return fields.map((field, index) => ({ ...field, id: ids[index], location: resolveFieldLocation(field) }));
  }, [extraction?.fields]);

  const selectedField = useMemo(() => fieldRows.find((field) => field.id === selectedFieldId) ?? fieldRows[0], [fieldRows, selectedFieldId]);
  const visibleFields = useMemo(() => {
    const needle = fieldSearch.trim().toLowerCase();
    return needle
      ? fieldRows.filter((field) => [field.fieldName, field.fieldValue].some((text) => (text ?? '').toLowerCase().includes(needle)))
      : fieldRows;
  }, [fieldRows, fieldSearch]);
  useEffect(() => {
    if (!selectedFieldId) return;
    document.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(selectedFieldId)}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [selectedFieldId]);
  const annotatedFields = useMemo<AnnotatedField[]>(() => fieldRows.map((f) => ({ id: f.id, name: f.fieldName, location: f.location })), [fieldRows]);
  const lowConfidenceCount = fieldRows.filter((field) => field.confidence < 70).length;
  // Server-reported extraction confidence; the client never averages field confidences itself.
  const extractionConfidencePercent = confidenceToPercent(typeof extraction?.overallConfidence === 'number' ? extraction.overallConfidence : null);
  const fallbackHistory: DocumentHistoryEvent[] = workspace ? [
    { documentId: workspace.documentId, eventType: 'Upload', category: 'UserAction', performedBy: workspace.uploadedBy ?? 'User', description: 'Document uploaded', timestamp: workspace.uploadedAt ?? workspace.receivedAt, source: 'derived' },
    { documentId: workspace.documentId, eventType: 'Queued', category: 'Workflow', performedBy: 'System', description: 'Entered processing queue', timestamp: workspace.receivedAt, source: 'derived' },
    ...(extraction ? [{ documentId: workspace.documentId, eventType: 'Extraction Completed', category: 'Workflow' as const, performedBy: 'System', description: `${extraction.fields?.length ?? 0} fields extracted`, timestamp: extraction.extractedAt, source: 'derived' }] : []),
  ] : [];
  const docDownload = useDocumentDownload(documentId, workspace?.displayFileName ?? `${documentId ?? 'document'}`);
  const history = useDocumentHistory(documentId, {}, timelineOpen);
  const historyEvents = history.allEvents.length ? history.allEvents : fallbackHistory;
  const extractionErrorInfo = extractionQuery.isError ? describeExtractionError(extractionQuery.error, 'You do not have permission to view the extraction result.') : null;

  if (!documentId) {
    return <ErrorState title="Document workspace unavailable" description="A document identifier is required to open the workspace." />;
  }

  if (workspaceQuery.isError) {
    const message = workspaceQuery.error instanceof Error ? workspaceQuery.error.message : 'Unable to load the document workspace.';
    return <ErrorState title="Document workspace unavailable" description={message} onRetry={() => { void workspaceQuery.refetch(); }} />;
  }

  if (workspaceQuery.isPending || !workspace) {
    return <ViewerSkeleton />;
  }

  const reportedLifecycle = toLifecycleState(workspace.status ?? workspace.documentStatus, workspace.currentStage);
  // Safety net: extraction results exist, so the document cannot still be queued/processing. Not while it is reprocessing: then the
  // fields are the previous run's and the document really is processing.
  const lifecycle = !reprocessing && isActiveLifecycleState(reportedLifecycle) && (extraction?.fields?.length ?? 0) > 0 ? 'ReviewRequired' : reportedLifecycle;
  const backTo = (location.state as { from?: string } | null)?.from ?? AppRoutes.documentsRepository;
  const documentTitle = workspace.displayFileName ?? 'Document';
  const documentUrl = workspace.documentUrl ?? workspace.previewUrl;

  const schemaName = formatSchemaName(workspace.schemaName);
  // Same source and conversion as the repository list, so both views show one number.
  const classificationPercent = confidenceToPercent(resolveDocumentConfidence(workspace.classificationConfidence, workspace.confidence));
  const requiresReview = lowConfidenceCount > 0 || lifecycle === 'ReviewRequired';
  const timelineSteps = buildLifecycleSteps(lifecycle);
  const findEvent = (needle: string) => historyEvents.find((event) => event.eventType.toLowerCase().includes(needle));
  const stageDetails: Record<string, LifecycleStageDetail | undefined> = {
    Upload: { occurredAt: findEvent('upload')?.timestamp ?? workspace.uploadedAt ?? workspace.receivedAt, detail: uploaderLabel(findEvent('upload')?.performedBy ?? workspace.uploadedBy, currentUserId, currentUserName) },
    Queued: { occurredAt: findEvent('queue')?.timestamp ?? workspace.uploadedAt ?? workspace.receivedAt, detail: 'Entered processing queue' },
    Extracted: { occurredAt: findEvent('extract')?.timestamp ?? extraction?.extractedAt, detail: extraction ? `${fieldRows.length} fields extracted` : undefined },
    'Review Required': { detail: lowConfidenceCount > 0 ? `${lowConfidenceCount} low-confidence field${lowConfidenceCount === 1 ? '' : 's'} need review` : 'Awaiting reviewer' },
    'Review Completed': { occurredAt: findEvent('approv')?.timestamp ?? workspace.updatedAt },
    Completed: { occurredAt: workspace.updatedAt },
  };
  // The legacy /documents/:id/review page has no field editing; open the enterprise review workspace instead.
  const openReview = async () => {
    setReviewNotice(null);
    setOpeningReview(true);
    try {
      let reviewId = await resolveReviewIdForDocument(workspace.documentId, documentTitle);
      // A Ready document has no review record yet: ask the server to create one, then open it.
      if (!reviewId && compactKey(workspace.status ?? workspace.documentStatus) === 'ready') {
        await RepositoryApi.requestReview(workspace.documentId);
        await queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
        await workspaceQuery.refetch();
        reviewId = await resolveReviewIdForDocument(workspace.documentId, documentTitle);
      }
      if (reviewId) navigate(`/reviews/${reviewId}/workspace`, { state: { fromDocument: location.pathname } });
      else setReviewNotice('No review record was found for this document yet.');
    } catch {
      setReviewNotice('Unable to open the review. Please try again.');
    } finally {
      setOpeningReview(false);
    }
  };
  const tabClass = (tab: MobileTab) => `document-viewer__pane${mobileTab === tab ? ' document-viewer__pane--active' : ''}`;

  const selectField = (field: ExtractionFieldRow) => {
    setSelectedFieldId(field.id);
    if (field.location) return; // annotation sync effect navigates and highlights
    try {
      const viewer = getPdfViewer();
      if (field.pageNumber > 0) navigateToPage(viewer, field.pageNumber);
    } catch {
      // viewer not ready; selection still applies to the extraction panel
    }
  };

  const handleViewerSelection = (text: string) => {
    const needle = text.trim().toLowerCase();
    if (!needle) return;
    const match = fieldRows.find((field) => {
      const value = (field.fieldValue ?? '').trim().toLowerCase();
      return value && (value === needle || value.includes(needle) || needle.includes(value));
    });
    if (match) {
      setSelectedFieldId(match.id);
      setMobileTab('extraction');
    }
  };

  return (
    <AppPage>
      <div className="document-viewer">
        <div className="document-viewer__header">
          <div>
            <Link className="document-viewer__back" to={backTo}>← Back To Documents</Link>
            <p className="eyebrow">DOCUMENT DETAILS</p>
            <div className="document-viewer__title-row">
              <h1>{documentTitle}</h1>
              {reprocessing && isActiveLifecycleState(lifecycle)
                ? <span className="pill p-warn" title={reprocessingTitle(reprocessing.reason)}>Reprocessing</span>
                : <StatusBadge state={lifecycle} />}
            </div>
            <p className="muted">Document Investigation Workspace · <strong>Read Only</strong></p>
          </div>
          <div className="document-viewer__command-bar" role="toolbar" aria-label="Document actions">
            {documentUrl ? <button type="button" className="secondary-button" disabled={docDownload.downloading} aria-busy={docDownload.downloading} onClick={() => void docDownload.download()}>{docDownload.downloading ? 'Downloading…' : 'Download'}</button> : <button type="button" className="secondary-button" disabled>Download</button>}
            {docDownload.error ? <span role="alert" className="muted">{docDownload.error}</span> : null}
            <ExportDataMenu documentId={workspace.documentId} fileName={workspace.displayFileName ?? workspace.documentId} disabled={!extraction} />
            <button type="button" className="secondary-button" onClick={() => setHistoryOpen(true)}>View History</button>
            {canClassify ? (
              <DocumentRowAction documentId={workspace.documentId} status={lifecycle}
                exportStatus={toExportStatus(exportStatuses.get(workspace.documentId))}
                reprocessing={Boolean(reprocessing)}
                onReprocess={() => setReprocessOpen(true)}
                onNotice={(text, retried) => { setReviewNotice(text); if (retried) void queryClient.invalidateQueries({ queryKey: ['exports'] }); }} />
            ) : null}
            {lifecycle === 'Approved' ? <button type="button" className="secondary-button" disabled={openingReview} onClick={() => void openReview()}>View Review Record</button> : null}
            {lifecycle === 'ReviewRequired' ? <button type="button" className="secondary-button" disabled={openingReview} aria-busy={openingReview} onClick={() => void openReview()}>{openingReview ? 'Opening…' : 'Open Review'}</button> : null}
            {reviewNotice ? <span role="alert" className="muted">{reviewNotice}</span> : null}
          </div>
          {reprocessing && isActiveLifecycleState(lifecycle) ? (
            <p role="status" className="muted document-viewer__reprocessing">
              Reprocessing: {reprocessingTitle(reprocessing.reason).toLowerCase()}. The fields below are from the previous run and are replaced when it finishes.
            </p>
          ) : null}
          {reprocessOpen ? (
            <ReprocessDialog
              documentIds={[workspace.documentId]}
              onClose={() => setReprocessOpen(false)}
              onDone={(result) => {
                setReprocessOpen(false);
                setReviewNotice(describeReprocessResult(result));
                void workspaceQuery.refetch();
                void queryClient.invalidateQueries();
              }}
            />
          ) : null}
        </div>

        <dl className="document-viewer__summary-bar" aria-label="Document summary">
          <div><dt>Schema</dt><dd><span className="e-badge e-badge-info e-badge-pill">{schemaName}</span></dd></div>
          <div><dt>Pages</dt><dd>{workspace.pageCount ?? 1}</dd></div>
          <div><dt>Classification Confidence</dt><dd>{classificationPercent === null ? formatConfidence(null) : <Badge tone={confidenceTone(classificationPercent)}>{classificationPercent}%</Badge>}</dd></div>
          <div><dt>Fields</dt><dd>{extraction ? <span className="e-badge e-badge-primary e-badge-pill">{fieldRows.length}</span> : '—'}</dd></div>
          <div><dt>Created</dt><dd>{formatDate(workspace.uploadedAt ?? workspace.receivedAt)}</dd></div>
        </dl>

        <div className="document-viewer__mobile-tabs" role="tablist" aria-label="Workspace sections">
          {(['viewer', 'extraction', 'timeline'] as MobileTab[]).map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={mobileTab === tab} className={`workspace-tab${mobileTab === tab ? ' workspace-tab--active' : ''}`} onClick={() => { setMobileTab(tab); if (tab === 'timeline') setTimelineOpen(true); }}>
              {tab === 'viewer' ? 'Viewer' : tab === 'extraction' ? 'Extraction' : 'Timeline'}
            </button>
          ))}
        </div>

        <div className="document-viewer__layout">
          <section className={`${tabClass('viewer')} document-viewer__surface document-viewer__surface--viewer`} aria-label="Document viewer">
            <PdfViewerSurface documentUrl={documentUrl} documentId={documentId} documentName={documentTitle} onTextSelected={handleViewerSelection} fields={annotatedFields} coordinateUnit={extraction?.coordinateUnit} selectedFieldId={selectedField?.id} onFieldSelect={(id) => { setSelectedFieldId(id); setMobileTab('extraction'); }} />
          </section>

          <aside className={`${tabClass('extraction')} panel card document-viewer__surface document-viewer__extraction`} aria-label="Extraction results">
            <div className="document-viewer__surface-header">
              <h2>Extraction Results</h2>
            </div>
            {extractionPending ? (
              <div className="panel card" role="status" aria-live="polite">
                <strong>Extraction in progress</strong>
                <p className="muted">Waiting for processing to complete. Results will appear here automatically.</p>
              </div>
            ) : extractionQuery.isPending ? (
              <LoadingState title="Loading extraction" description="Fetching the latest server-authored field set." />
            ) : extractionErrorInfo ? (
              <ErrorState title={extractionErrorInfo.title} description={extractionErrorInfo.description} />
            ) : extraction ? (
              <>
                <input type="search" className="document-viewer__field-search" placeholder="Search fields..." aria-label="Search extracted fields" value={fieldSearch} onChange={(event) => setFieldSearch(event.target.value)} />
                <div className="document-viewer__kpis" aria-label="Extraction summary">
                  <span className="document-viewer__kpi">Fields <strong>{fieldRows.length}</strong></span>
                  <span className="document-viewer__kpi">Extraction Confidence <strong>{formatConfidence(extractionConfidencePercent === null ? null : extractionConfidencePercent / 100)}</strong></span>
                  <span className="document-viewer__kpi">Low Field Confidence <strong>{lowConfidenceCount}</strong></span>
                  {requiresReview ? <span className="document-viewer__kpi document-viewer__kpi--warn">Review Required</span> : null}
                </div>
                {fieldRows.length > 0 && visibleFields.length === 0 ? <EmptyState title="No matching fields" description="No extracted field matches your search." /> : null}
                {visibleFields.length > 0 ? (
                  <div className="document-viewer__field-list" role="list" aria-label="Extracted fields">
                    {groupTableFields(visibleFields).map((item) => (item.kind === 'table' ? (
                      <FieldTableView key={`table:${item.table.name}`} table={item.table} selectedId={selectedField?.id} onSelect={selectField} />
                    ) : ((field) => (
                      <button key={field.id} data-field-id={field.id} title="Click to locate field in document" type="button" aria-pressed={selectedField?.id === field.id} className={`document-viewer__field-item${selectedField?.id === field.id ? ' document-viewer__field-item--active' : ''}`} onClick={() => selectField(field)}>
                        <strong>{field.fieldName}</strong>
                        <span>{field.fieldValue || 'Unavailable'}</span>
                        <Badge tone={confidenceTone(field.confidence)}>{field.confidence}%</Badge>
                        {selectedField?.id === field.id ? (
                          <small className="document-viewer__field-meta">Field Confidence: {field.confidence}% · Page: {field.pageNumber}{field.location ? '' : ' · Location unavailable'}</small>
                        ) : null}
                      </button>
                    ))(item.field)))}
                  </div>
                ) : (
                  fieldRows.length === 0 ? <EmptyState title="No extracted fields" description="Extraction data is not available for this document yet." /> : null
                )}
              </>
            ) : null}
          </aside>
        </div>

        <LifecycleSummary steps={timelineSteps} onViewFull={() => setTimelineOpen(true)} />
      </div>
      {timelineOpen ? (
        <LifecycleTimelineSidebar steps={timelineSteps} details={stageDetails} onClose={() => { setTimelineOpen(false); setMobileTab('viewer'); }} />
      ) : null}
      <DocumentHistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        documentId={workspace.documentId}
        fallbackEvents={fallbackHistory}
        lifecycleStage={lifecycle}
      />
    </AppPage>
  );
}

export { DocumentWorkspacePage as default };
