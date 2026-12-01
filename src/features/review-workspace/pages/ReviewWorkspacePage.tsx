import { useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { AppPage } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { buildFieldId, buildSelectedFieldState, maintainSelection } from '../services/FieldSelectionService';
import { clearSelectedField, setSelectedField } from '../store/reviewWorkspaceSelectionSlice';
import { useDocumentStatusQuery } from '@/hooks/useDocumentStatusQuery';
import { ProcessingFailedView, ProcessingStateView } from '@/features/processing';
import { useReviewWorkspaceQuery } from '../queries/reviewWorkspace.queries';
import { useDocumentContentQuery } from '../queries/useDocumentContentQuery';
import { useMediaQuery, getFieldAccentColor } from './workspace/workspaceHelpers';
import { ReviewFieldCard, ReviewMobileTabs, ReviewWorkspaceSkeleton, SelectedFieldDetails } from './workspace/workspaceParts';
import { ReviewDocumentViewerPanel } from './workspace/ReviewDocumentViewerPanel';

export function ReviewWorkspacePage() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const selectedField = useAppSelector((state) => state.reviewWorkspaceSelection.selectedField);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const fieldStackRef = useRef<HTMLDivElement | null>(null);

  const lifecycleQuery = useDocumentStatusQuery(documentId);
  const lifecycle = lifecycleQuery.data;
  // Workspace data (and therefore the PDF viewer) only loads once the document is review-ready.
  // If the status endpoint is unavailable we do not block access.
  const lifecycleResolved = Boolean(lifecycle) || lifecycleQuery.isError;
  const lifecycleBlocked = lifecycle ? (lifecycle.status === 'Queued' || lifecycle.status === 'Processing' || lifecycle.status === 'Failed') : false;
  const workspaceDocumentId = lifecycleResolved && !lifecycleBlocked ? documentId : undefined;

  const reviewWorkspaceQuery = useReviewWorkspaceQuery(workspaceDocumentId);
  const documentContentQuery = useDocumentContentQuery(workspaceDocumentId);

  const reviewWorkspace = reviewWorkspaceQuery.data;
  const document = reviewWorkspace?.document;
  const extractionFields = reviewWorkspace?.extractionFields ?? [];

  useEffect(() => {
    const nextSelected = maintainSelection(selectedField, extractionFields);

    if ((nextSelected?.fieldId ?? null) !== (selectedField?.fieldId ?? null)) {
      if (nextSelected) {
        dispatch(setSelectedField(nextSelected));
      } else {
        dispatch(clearSelectedField());
      }
    }
  }, [dispatch, extractionFields, selectedField]);

  useEffect(() => {
    if (!selectedField?.fieldId) {
      return;
    }

    const fieldElement = Array.from(fieldStackRef.current?.querySelectorAll<HTMLButtonElement>('button[data-review-field-id]') ?? [])
      .find((element) => element.dataset.reviewFieldId === selectedField.fieldId);

    fieldElement?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [selectedField?.fieldId]);

  const selectedFieldDetails = useMemo(
    () => extractionFields.find((field) => buildFieldId(field) === selectedField?.fieldId) ?? extractionFields[0] ?? null,
    [extractionFields, selectedField?.fieldId],
  );

  const selectedFieldAccentColor = useMemo(() => {
    if (!selectedFieldDetails) {
      return undefined;
    }

    return getFieldAccentColor(buildFieldId(selectedFieldDetails)).borderColor;
  }, [selectedFieldDetails]);

  const reviewFieldCards = useMemo(() => extractionFields.map((field) => {
    const fieldId = buildFieldId(field);
    const isSelected = selectedField?.fieldId === fieldId;
    const accentColor = getFieldAccentColor(fieldId).borderColor;

    return (
      <ReviewFieldCard
        key={fieldId}
        fieldId={fieldId}
        field={field}
        selected={isSelected}
        accentColor={accentColor}
        onSelect={() => dispatch(setSelectedField(buildSelectedFieldState(field)))}
      />
    );
  }), [dispatch, extractionFields, selectedField?.fieldId]);

  if (!documentId) {
    return <ErrorState title="Review workspace unavailable" description="A document identifier is required to open the review page." />;
  }

  if (lifecycle && lifecycle.status === 'Failed') {
    return (
      <AppPage>
        <ProcessingFailedView status={lifecycle} />
      </AppPage>
    );
  }

  if (lifecycle && lifecycleBlocked) {
    return (
      <AppPage>
        <ProcessingStateView state={lifecycle.status} currentStage={lifecycle.currentStage} progress={lifecycle.progress} />
      </AppPage>
    );
  }

  if (!lifecycleResolved || reviewWorkspaceQuery.isPending) {
    return <ReviewWorkspaceSkeleton />;
  }

  if (reviewWorkspaceQuery.isError || !reviewWorkspace) {
    const message = reviewWorkspaceQuery.error instanceof Error
      ? reviewWorkspaceQuery.error.message
      : 'Unable to load the review workspace.';

    return <ErrorState title="Review workspace unavailable" description={message} />;
  }

  const documentTitle = document?.documentName || reviewWorkspace.document.documentId;
  const documentType = document?.documentType || reviewWorkspace.document.documentType;
  const backToDocuments = () => navigate(AppRoutes.documentsRepository);

  const viewerPanel = (
    <section className="panel review-station__viewer-panel" aria-label="Original PDF viewer">
      <div className="review-station__details-header">
        <div>
          <div className="review-station__pane-title">PDF Viewer</div>
          <h2>Review original document</h2>
        </div>
      </div>
      <ReviewDocumentViewerPanel
        documentId={reviewWorkspace.document.documentId}
        documentName={documentTitle}
        selectedField={selectedField}
        extractionFields={extractionFields}
        documentContent={documentContentQuery.data}
        isDocumentContentLoading={documentContentQuery.isPending}
        documentContentError={documentContentQuery.error instanceof Error ? documentContentQuery.error : null}
      />
    </section>
  );

  const extractionPanel = (
    <section className="panel review-station__details-panel" aria-label="Extracted fields">
      <div className="review-station__details-header">
        <div>
          <div className="review-station__pane-title">Extraction Data</div>
          <h2>Business field review</h2>
        </div>
        <Badge tone={extractionFields.length > 0 ? 'neutral' : 'warning'}>{extractionFields.length} fields</Badge>
      </div>

      {documentContentQuery.isPending ? (
        <div className="review-station__details-loading">
          <LoadingState title="Loading extraction data" description="The review workspace is waiting for the server-normalized extraction fields." />
        </div>
      ) : extractionFields.length === 0 ? (
        <EmptyState title="No extraction data" description="The server did not return business field data for this document." />
      ) : (
        <div ref={fieldStackRef} className="review-station__field-stack" role="list" aria-label="Extraction data">
          {reviewFieldCards}
          <SelectedFieldDetails field={selectedFieldDetails} accentColor={selectedFieldAccentColor} />
        </div>
      )}
    </section>
  );

  return (
    <AppPage>
      <div className="review-station">
        <header className="review-station__hero panel">
          <div className="review-station__hero-copy">
            <p className="eyebrow">Review</p>
            <h1>{documentTitle}</h1>
            <p className="muted">{documentTitle} · {documentType}</p>
          </div>
          <div className="review-station__hero-actions">
            <button type="button" className="button secondary review-station__back-button" onClick={backToDocuments}>
              ← Back To Documents
            </button>
          </div>
        </header>

        {isMobile ? (
          <ReviewMobileTabs viewer={viewerPanel} extraction={extractionPanel} />
        ) : (
          <div className="review-station__layout">
            {viewerPanel}
            {extractionPanel}
          </div>
        )}
      </div>
    </AppPage>
  );
}
