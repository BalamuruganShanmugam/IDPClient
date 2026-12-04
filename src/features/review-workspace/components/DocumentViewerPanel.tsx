import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inject, PdfViewerComponent, Magnification, Navigation, Toolbar, Annotation } from '@syncfusion/ej2-react-pdfviewer';
import { WorkspaceViewerLoadFailed } from './WorkspaceErrorStates';
import type { ReviewWorkspaceDocumentContentDto } from '../models';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';
import { buildHighlightDescriptor } from '../services/HighlightService';
import { loadDocument } from '../services/DocumentViewerService';
import { focusViewer, navigateToPage } from '../services/DocumentNavigationService';
import { getFieldAccentColor, getFieldAnnotationColor, getPageSize, tableOutlines, toAnnotationBounds, type AnnotatableField, type CoordinateUnit } from '../services/AnnotationMappingService';
import { HighlightOverlayLayer } from './HighlightOverlayLayer';
import { useViewerSynchronization } from '../services/ViewerSynchronizationService';

const rawPdfViewerResourceUrl = import.meta.env.VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL as string | undefined;
const pdfViewerResourceUrl = rawPdfViewerResourceUrl && rawPdfViewerResourceUrl.trim() !== '' ? rawPdfViewerResourceUrl : undefined;

type DocumentViewerPanelProps = {
  documentId: string;
  documentName: string;
  selectedField: SelectedFieldState | null;
  documentContent?: ReviewWorkspaceDocumentContentDto;
  isDocumentContentLoading: boolean;
  documentContentError: Error | null;
  /**
   * S-004R (Lock A1): canonical review document source (`viewer.documentUrl`).
   * When present, the panel loads PDF bytes from this URL (D06) and skips the
   * legacy `/content` availability flow. Absent → legacy behavior, unchanged.
   */
  documentUrl?: string;
  /** When provided, each field with a location is drawn as a selectable annotation on the PDF. */
  fields?: AnnotatableField[];
  coordinateUnit?: CoordinateUnit;
  onFieldSelect?: (fieldId: string) => void;
};

export function DocumentViewerPanel({
  documentId,
  documentName,
  selectedField,
  documentContent,
  isDocumentContentLoading,
  documentContentError,
  documentUrl,
  fields,
  coordinateUnit = 'points',
  onFieldSelect,
}: DocumentViewerPanelProps) {
  const viewerRef = useRef<any>(null);
  const loadedDocumentIdRef = useRef<string | null>(null);
  const [viewerResourceLoaded, setViewerResourceLoaded] = useState(false);
  const [documentLoadError, setDocumentLoadError] = useState<string | null>(null);
  const annotationIdByFieldIdRef = useRef<Map<string, string>>(new Map());
  const useAnnotations = Boolean(fields);
  const highlight = useMemo(() => buildHighlightDescriptor(selectedField), [selectedField]);

  useViewerSynchronization(viewerRef, selectedField);

  useEffect(() => {
    loadedDocumentIdRef.current = null;
    annotationIdByFieldIdRef.current = new Map();
    setViewerResourceLoaded(false);
    setDocumentLoadError(null);
  }, [documentId]);

  // Resolve the annotation lazily (map first, then the viewer's live collection by customData/subject),
  // navigate to its page, then select it so the viewer scrolls the bounding box into view.
  const selectFieldAnnotation = useCallback((fieldId: string, pageNumber?: number) => {
    const viewer = viewerRef.current;
    if (!viewer) return false;
    if (pageNumber) navigateToPage(viewer, pageNumber);
    let annotationId = annotationIdByFieldIdRef.current.get(fieldId);
    if (!annotationId) {
      const live = (viewer.annotationCollection ?? []).find(
        (a: { customData?: { fieldId?: string }; annotationId?: string }) => a?.customData?.fieldId === fieldId,
      );
      annotationId = live?.annotationId;
      if (annotationId) annotationIdByFieldIdRef.current.set(fieldId, annotationId);
    }
    if (!annotationId || typeof viewer.annotation?.selectAnnotation !== 'function') return false;
    try {
      viewer.annotation.selectAnnotation(annotationId);
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleDocumentLoad = useCallback((args: { pageData?: unknown }) => {
    const viewer = viewerRef.current;
    if (!viewer || !fields) return;
    const map = new Map<string, string>();
    try {
      // Table boxes first (under the cells): one around the table, a thin band per row.
      tableOutlines(fields).forEach((outline) => {
        if (typeof viewer.annotation?.addAnnotation !== 'function') return;
        const bounds = toAnnotationBounds(outline.loc, coordinateUnit, getPageSize(args?.pageData, outline.pageNumber));
        if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
        viewer.annotation.addAnnotation('Rectangle', {
          offset: { x: bounds.left - 2, y: bounds.top - 2 },
          pageNumber: outline.pageNumber,
          width: bounds.width + 4,
          height: bounds.height + 4,
          strokeColor: getFieldAccentColor(outline.tablePath),
          thickness: outline.rowIndex == null ? 2 : 1,
          opacity: outline.rowIndex == null ? 1 : 0.5,
          isLock: true,
          allowedInteractions: [],
          subject: outline.rowIndex == null ? `${outline.tablePath} table` : `${outline.tablePath} row ${outline.rowIndex}`,
          customData: { tableOutline: outline.tablePath },
        });
      });
      fields.forEach((field) => {
        const loc = field.locationMetadata;
        if (!loc || typeof viewer.annotation?.addAnnotation !== 'function') return;
        const bounds = toAnnotationBounds(loc, coordinateUnit, getPageSize(args?.pageData, loc.pageNumber));
        if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
        viewer.annotation.addAnnotation('Rectangle', {
          offset: { x: bounds.left, y: bounds.top },
          pageNumber: loc.pageNumber,
          width: bounds.width,
          height: bounds.height,
          strokeColor: getFieldAnnotationColor(field),
          thickness: 1,
          isLock: true,
          allowedInteractions: ['Select'],
          subject: field.fieldName,
          customData: { fieldId: field.fieldId },
        });
        const added = viewer.annotationCollection?.[viewer.annotationCollection.length - 1];
        if (added?.annotationId) map.set(field.fieldId, added.annotationId);
      });
    } catch {
      // Annotation mapping must never block document viewing.
    }
    annotationIdByFieldIdRef.current = map;
    loadedDocumentIdRef.current = documentId;
    if (selectedField) selectFieldAnnotation(selectedField.fieldId, selectedField.pageNumber);
  }, [documentId, fields, coordinateUnit, selectedField, selectFieldAnnotation]);

  const handleAnnotationSelect = useCallback((args: { annotation?: { customData?: { fieldId?: string } }; annotationId?: string }) => {
    let fieldId = args.annotation?.customData?.fieldId;
    if (!fieldId && args.annotationId) {
      fieldId = [...annotationIdByFieldIdRef.current.entries()].find(([, id]) => id === args.annotationId)?.[0];
    }
    if (fieldId && fieldId !== selectedField?.fieldId) onFieldSelect?.(fieldId);
  }, [onFieldSelect, selectedField?.fieldId]);

  // Extraction -> Viewer: page navigation can re-render the page, so retry selection once after it settles.
  useEffect(() => {
    if (!useAnnotations || !selectedField || !viewerResourceLoaded || loadedDocumentIdRef.current !== documentId) return undefined;
    const { fieldId, pageNumber } = selectedField;
    selectFieldAnnotation(fieldId, pageNumber);
    const timer = window.setTimeout(() => selectFieldAnnotation(fieldId, pageNumber), 250);
    return () => window.clearTimeout(timer);
  }, [useAnnotations, selectedField, selectFieldAnnotation, viewerResourceLoaded, documentId]);

  useEffect(() => {
    if (!viewerResourceLoaded) {
      return;
    }

    // S-004R (Lock A1/D06): in review mode, viewer.documentUrl is canonical;
    // the legacy /content availability gate does not apply.
    if (documentUrl) {
      if (loadedDocumentIdRef.current === documentId) {
        return;
      }
    } else if (!documentContent || documentContentError || isDocumentContentLoading || !documentContent.documentAvailable) {
      return;
    }

    if (loadedDocumentIdRef.current === documentId) {
      return;
    }

    let cancelled = false;

    async function loadPdf() {
      try {
        const blob = await loadDocument(documentId, documentUrl);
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
  }, [documentId, documentContent, documentContentError, isDocumentContentLoading, selectedField, viewerResourceLoaded, documentUrl]);

  const legacyUnavailable = !documentUrl && (documentContentError || documentContent?.documentAvailable === false);

  if (legacyUnavailable || documentLoadError) {
    return <WorkspaceViewerLoadFailed />;
  }

  return (
    <div className="review-workspace__viewer-shell">
      <div className="review-workspace__viewer-main" aria-label={`${documentName} PDF viewer`}>
      {useAnnotations ? null : <HighlightOverlayLayer highlight={highlight} />}
      <PdfViewerComponent
        ref={viewerRef}
        id="review-workspace-pdf"
        style={{ width: '100%', height: '100%' }}
        enableNavigationToolbar={false}
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        resourceUrl={pdfViewerResourceUrl ?? 'https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib'}
        resourcesLoaded={() => setViewerResourceLoaded(true)}
        documentLoad={handleDocumentLoad}
        annotationSelect={handleAnnotationSelect}
      >
        <Inject services={[Toolbar, Magnification, Navigation, Annotation]} />
      </PdfViewerComponent>
      {!viewerResourceLoaded || (!documentUrl && isDocumentContentLoading) ? (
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
