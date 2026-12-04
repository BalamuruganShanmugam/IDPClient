import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Inject, PdfViewerComponent, Magnification, Navigation, Toolbar } from '@syncfusion/ej2-react-pdfviewer';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { AppPage } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { ReviewWorkspaceDocumentContentDto, ReviewWorkspaceExtractionFieldDto } from '../models';
import { buildFieldId, buildSelectedFieldState, maintainSelection } from '../services/FieldSelectionService';
import { focusViewer, navigateToPage } from '../services/DocumentNavigationService';
import { buildHighlightDescriptor } from '../services/HighlightService';
import { loadDocument } from '../services/DocumentViewerService';
import { clearSelectedField, setSelectedField } from '../store/reviewWorkspaceSelectionSlice';
import { useReviewWorkspaceQuery } from '../queries/reviewWorkspace.queries';
import { useDocumentContentQuery } from '../queries/useDocumentContentQuery';
import { ConfidenceBadge } from './ConfidenceIndicator';
import { HighlightOverlayLayer } from './HighlightOverlayLayer';
import { WorkspaceViewerLoadFailed } from './WorkspaceErrorStates';
import { useViewerSynchronization } from '../services/ViewerSynchronizationService';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';

const rawPdfViewerResourceUrl = import.meta.env.VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL as string | undefined;
const pdfViewerResourceUrl = rawPdfViewerResourceUrl && rawPdfViewerResourceUrl.trim() !== '' ? rawPdfViewerResourceUrl : undefined;

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(query);
    const updateMatches = () => setMatches(mediaQuery.matches);

    updateMatches();
    mediaQuery.addEventListener('change', updateMatches);

    return () => {
      mediaQuery.removeEventListener('change', updateMatches);
    };
  }, [query]);

  return matches;
}

function formatConfidenceLabel(confidence: number) {
  if (confidence >= 90) {
    return 'success';
  }

  if (confidence >= 70) {
    return 'warning';
  }

  return 'danger';
}

function ReviewWorkspaceSkeleton() {
  return (
    <AppPage>
      <div className="review-station review-station--loading" aria-busy="true">
        <div className="review-station__hero panel">
          <div className="review-station__hero-copy">
            <div className="review-station__skeleton review-station__skeleton--title" />
            <div className="review-station__skeleton review-station__skeleton--line" />
          </div>
          <div className="review-station__hero-actions">
            <div className="review-station__skeleton review-station__skeleton--pill" />
          </div>
        </div>

        <div className="review-station__layout">
          <section className="panel review-station__viewer-panel">
            <div className="review-station__skeleton review-station__skeleton--section" />
            <div className="review-station__skeleton review-station__skeleton--viewer" />
          </section>
          <section className="panel review-station__details-panel">
            <div className="review-station__skeleton review-station__skeleton--section" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="review-station__field-card review-station__field-card--skeleton">
                <div className="review-station__skeleton review-station__skeleton--line" />
                <div className="review-station__skeleton review-station__skeleton--input" />
              </div>
            ))}
          </section>
        </div>
      </div>
    </AppPage>
  );
}

function ReviewFieldCard({
  fieldId,
  field,
  selected,
  onSelect,
}: {
  fieldId: string;
  field: ReviewWorkspaceExtractionFieldDto;
  selected: boolean;
  onSelect: () => void;
}) {
  const isLowConfidence = field.confidence < 70;

  return (
    <button
      type="button"
      className={`review-station__field-card${selected ? ' review-station__field-card--active' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
      data-review-field-id={fieldId}
    >
      <div className="review-station__field-card-head">
        <div className="review-station__field-copy">
          <span className="review-station__field-label">{field.fieldName}</span>
          <span className="review-station__field-meta">Page {field.pageNumber}</span>
        </div>
        <ConfidenceBadge value={field.confidence} label={`${field.fieldName} confidence`} />
      </div>

      <div className="review-station__field-value">{field.fieldValue || 'Unavailable'}</div>

      {isLowConfidence ? (
        <p className="review-station__field-hint">Low confidence. Verify against source document.</p>
      ) : null}
    </button>
  );
}

function SelectedFieldDetails({ field }: { field: ReviewWorkspaceExtractionFieldDto | null; }) {
  if (!field) {
    return <EmptyState title="No field selected" description="Select a field to review its value and source highlight." />;
  }

  return (
    <section className="review-station__selected-field" aria-label="Selected field details">
      <div className="review-station__details-header">
        <div>
          <div className="review-station__pane-title">Selected field</div>
          <h2>{field.fieldName}</h2>
        </div>
        <Badge tone={field.locationMetadata ? 'success' : 'warning'}>{field.locationMetadata ? 'Highlight ready' : 'Highlight unavailable'}</Badge>
      </div>

      <dl className="review-station__selected-grid">
        <div>
          <dt>Field Confidence</dt>
          <dd><Badge tone={formatConfidenceLabel(field.confidence)}>{field.confidence}%</Badge></dd>
        </div>
        <div>
          <dt>Value</dt>
          <dd>{field.fieldValue || 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Page</dt>
          <dd>{field.pageNumber}</dd>
        </div>
        <div>
          <dt>Validation</dt>
          <dd>{field.validationStatus}</dd>
        </div>
      </dl>

      {field.confidence < 70 ? <p className="review-station__selected-note">Low confidence. Verify against source document.</p> : null}
    </section>
  );
}

function ReviewMobileTabs({ viewer, extraction }: { viewer: React.ReactNode; extraction: React.ReactNode; }) {
  return (
    <div className="review-station__mobile-tabs panel">
      <TabComponent heightAdjustMode="Auto">
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Viewer' }} content={viewer} />
          <TabItemDirective header={{ text: 'Extracted Fields' }} content={extraction} />
        </TabItemsDirective>
      </TabComponent>
    </div>
  );
}

function ReviewDocumentViewerPanel({
  documentId,
  documentName,
  selectedField,
  documentContent,
  isDocumentContentLoading,
  documentContentError,
  documentType,
  classificationConfidence,
}: {
  documentId: string;
  documentName: string;
  selectedField: SelectedFieldState | null;
  documentContent?: ReviewWorkspaceDocumentContentDto;
  isDocumentContentLoading: boolean;
  documentContentError: Error | null;
  documentType: string;
  classificationConfidence: number;
}) {
  const viewerRef = useRef<any>(null);
  const loadedDocumentIdRef = useRef<string | null>(null);
  const [viewerResourceLoaded, setViewerResourceLoaded] = useState(false);
  const [documentLoadError, setDocumentLoadError] = useState<string | null>(null);
  const highlight = useMemo(() => buildHighlightDescriptor(selectedField), [selectedField]);

  useViewerSynchronization(viewerRef, selectedField);

  useEffect(() => {
    loadedDocumentIdRef.current = null;
    setViewerResourceLoaded(false);
    setDocumentLoadError(null);
  }, [documentId]);

  useEffect(() => {
    if (!viewerResourceLoaded) {
      return;
    }

    if (!documentContent || documentContentError || isDocumentContentLoading || !documentContent.documentAvailable) {
      return;
    }

    if (loadedDocumentIdRef.current === documentId) {
      return;
    }

    let cancelled = false;

    async function loadPdf() {
      try {
        const blob = await loadDocument(documentId);
        const bytes = new Uint8Array(await blob.arrayBuffer());

        if (cancelled) {
          return;
        }

        const viewer = viewerRef.current;
        if (!viewer || typeof viewer.load !== 'function') {
          throw new Error('The PDF viewer is not ready.');
        }

        viewer.load(bytes, '');
        if (selectedField) {
          navigateToPage(viewer, selectedField.pageNumber);
          focusViewer(viewer);
        }

        loadedDocumentIdRef.current = documentId;
        setDocumentLoadError(null);
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Unable to load the document file stream.';
          setDocumentLoadError(message);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
    };
  }, [documentId, documentContent, documentContentError, isDocumentContentLoading, selectedField, viewerResourceLoaded]);

  if (documentContentError || documentLoadError || documentContent?.documentAvailable === false) {
    return <WorkspaceViewerLoadFailed />;
  }

  return (
    <div className="review-workspace__viewer-shell">
      <div className="review-workspace__viewer-main" aria-label={`${documentName} PDF viewer`}>
        <HighlightOverlayLayer highlight={highlight} />
      <PdfViewerComponent
        ref={viewerRef}
        id="review-workspace-pdf"
        style={{ width: '100%', height: '100%' }}
        enableNavigationToolbar={false}
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        resourceUrl={pdfViewerResourceUrl ?? 'https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib'}
        created={() => setViewerResourceLoaded(true)}
      >
        <Inject services={[Toolbar, Magnification, Navigation]} />
      </PdfViewerComponent>
      {!viewerResourceLoaded || isDocumentContentLoading ? (
        <div className="review-workspace__viewer-loading" aria-live="polite">
          <div className="review-workspace__viewer-loading-card">
            <p className="review-workspace__viewer-loading-title">Loading document</p>
            <p className="review-workspace__viewer-loading-copy">The viewer is initializing and will load the file stream once the document metadata is ready.</p>
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}

export function ReviewWorkspacePage() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const selectedField = useAppSelector((state) => state.reviewWorkspaceSelection.selectedField);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const fieldStackRef = useRef<HTMLDivElement | null>(null);

  const reviewWorkspaceQuery = useReviewWorkspaceQuery(documentId);
  const documentContentQuery = useDocumentContentQuery(documentId);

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

  const reviewFieldCards = useMemo(() => extractionFields.map((field) => {
    const fieldId = buildFieldId(field);
    const isSelected = selectedField?.fieldId === fieldId;

    return (
      <ReviewFieldCard
        key={fieldId}
        fieldId={fieldId}
        field={field}
        selected={isSelected}
        onSelect={() => dispatch(setSelectedField(buildSelectedFieldState(field)))}
      />
    );
  }), [dispatch, extractionFields, selectedField?.fieldId]);

  if (!documentId) {
    return <ErrorState title="Review workspace unavailable" description="A document identifier is required to open the review page." />;
  }

  if (reviewWorkspaceQuery.isPending) {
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
        documentContent={documentContentQuery.data}
        isDocumentContentLoading={documentContentQuery.isPending}
        documentContentError={documentContentQuery.error instanceof Error ? documentContentQuery.error : null}
        documentType={document?.documentType ?? '—'}
        classificationConfidence={reviewWorkspace.classificationSummary.classificationConfidence}
      />
    </section>
  );

  const extractionPanel = (
    <section className="panel review-station__details-panel" aria-label="Extracted fields">
      <div className="review-station__details-header">
        <div>
          <div className="review-station__pane-title">Extracted Fields</div>
          <h2>Field validation</h2>
        </div>
        <Badge tone={extractionFields.length > 0 ? 'neutral' : 'warning'}>{extractionFields.length} fields</Badge>
      </div>

      {documentContentQuery.isPending ? (
        <div className="review-station__details-loading">
          <LoadingState title="Loading document content" description="The viewer will load the file stream after content metadata is available." />
        </div>
      ) : extractionFields.length === 0 ? (
        <EmptyState title="No extracted fields" description="The server did not return field-level extraction details for this document." />
      ) : (
        <div ref={fieldStackRef} className="review-station__field-stack" role="list" aria-label="Extracted fields">
          {reviewFieldCards}
          <SelectedFieldDetails field={selectedFieldDetails} />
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

export { ReviewWorkspacePage as default };
