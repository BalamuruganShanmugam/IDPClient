import { useCallback, useEffect, useRef, useState } from 'react';
import { Inject, PdfViewerComponent, Magnification, Navigation, Toolbar, Annotation, FormDesigner, FormFields } from '@syncfusion/ej2-react-pdfviewer';
import { useAppDispatch } from '@/store/hooks';
import type { ReviewWorkspaceDocumentContentDto, ReviewWorkspaceExtractionFieldDto } from '../../models';
import { buildFieldId, buildSelectedFieldState } from '../../services/FieldSelectionService';
import { focusViewer, navigateToPage } from '../../services/DocumentNavigationService';
import { loadDocument } from '../../services/DocumentViewerService';
import { setSelectedField, type SelectedFieldState } from '../../store/reviewWorkspaceSelectionSlice';
import { WorkspaceViewerLoadFailed } from '../../components/WorkspaceErrorStates';
import { useViewerSynchronization } from '../../services/ViewerSynchronizationService';
import { formatBusinessFieldName, getFieldAccentColor, getPageBounds, getPageSize, safeParsePageData } from './workspaceHelpers';

const rawPdfViewerResourceUrl = import.meta.env.VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL as string | undefined;
const pdfViewerResourceUrl = rawPdfViewerResourceUrl && rawPdfViewerResourceUrl.trim() !== '' ? rawPdfViewerResourceUrl : undefined;

export function ReviewDocumentViewerPanel({
  documentId,
  documentName,
  selectedField,
  extractionFields,
  documentContent,
  isDocumentContentLoading,
  documentContentError,
}: {
  documentId: string;
  documentName: string;
  selectedField: SelectedFieldState | null;
  extractionFields: ReviewWorkspaceExtractionFieldDto[];
  documentContent?: ReviewWorkspaceDocumentContentDto;
  isDocumentContentLoading: boolean;
  documentContentError: Error | null;
}) {
  const viewerRef = useRef<any>(null);
  const loadedDocumentIdRef = useRef<string | null>(null);
  const annotationIdByFieldIdRef = useRef<Map<string, string>>(new Map());
  const dispatch = useAppDispatch();
  const [viewerResourceLoaded, setViewerResourceLoaded] = useState(false);
  const [documentLoadError, setDocumentLoadError] = useState<string | null>(null);

  useViewerSynchronization(viewerRef, selectedField);

  useEffect(() => {
    loadedDocumentIdRef.current = null;
    annotationIdByFieldIdRef.current = new Map();
    setViewerResourceLoaded(false);
    setDocumentLoadError(null);
  }, [documentId]);

  const handleDocumentLoad = useCallback((args: { pageData?: unknown }) => {
    const viewer = viewerRef.current;

    if (!viewer) {
      return;
    }

    try {
      const pageData = typeof args?.pageData === 'string'
        ? safeParsePageData(args.pageData)
        : args?.pageData;

      const annotationMap = new Map<string, string>();

      extractionFields.forEach((field) => {
        const fieldId = buildFieldId(field);
        const pageSize = getPageSize(pageData, field.pageNumber);
        const bounds = getPageBounds(field, pageSize);

        if (!bounds) {
          return;
        }

        const annotationSettings = {
          offset: { x: bounds.left, y: bounds.top },
          pageNumber: field.pageNumber,
          width: bounds.width,
          height: bounds.height,
          strokeColor: getFieldAccentColor(fieldId).borderColor,
          thickness: 1,
          isLock: true,
          allowedInteractions: ['Select'],
          subject: formatBusinessFieldName(field.fieldName),
          customData: { fieldId },
        };

        if (typeof viewer.annotation?.addAnnotation === 'function') {
          viewer.annotation.addAnnotation('Rectangle', annotationSettings);
        }

        const annotation = viewer.annotationCollection?.[viewer.annotationCollection.length - 1];

        if (annotation?.annotationId) {
          annotationMap.set(fieldId, annotation.annotationId);
        }
      });

      annotationIdByFieldIdRef.current = annotationMap;
      loadedDocumentIdRef.current = documentId;

      if (selectedField) {
        const selectedAnnotationId = annotationMap.get(selectedField.fieldId);

        if (selectedAnnotationId && typeof viewer.select === 'function') {
         // viewer.select([selectedAnnotationId], viewer.annotationSelectorSettings);
        viewer.annotation.selectAnnotation(selectedAnnotationId);
        }

        navigateToPage(viewer, selectedField.pageNumber);
        focusViewer(viewer);
      }

      setDocumentLoadError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to add source annotations to the document.';
      setDocumentLoadError(message);
    }
  }, [documentId, extractionFields, selectedField]);

  const handleAnnotationSelect = useCallback((args: { annotation?: { customData?: { fieldId?: string } } }) => {
    const fieldId = args.annotation?.customData?.fieldId;

    if (!fieldId || selectedField?.fieldId === fieldId) {
      return;
    }

    const field = extractionFields.find((candidate) => buildFieldId(candidate) === fieldId);

    if (field) {
      dispatch(setSelectedField(buildSelectedFieldState(field)));
    }
  }, [dispatch, extractionFields, selectedField?.fieldId]);

  useEffect(() => {
    if (!viewerResourceLoaded || loadedDocumentIdRef.current !== documentId || !selectedField) {
      return;
    }

    const viewer = viewerRef.current;
    const annotationId = annotationIdByFieldIdRef.current.get(selectedField.fieldId);

    if (!viewer || !annotationId || typeof viewer.select !== 'function') {
      return;
    }
   // viewer.select([selectedAnnotationId], viewer.annotationSelectorSettings);
        viewer.annotation.selectAnnotation(annotationId);
   // viewer.select([annotationId], viewer.annotationSelectorSettings);
  }, [documentId, selectedField, viewerResourceLoaded]);

  useEffect(() => {
    if (!viewerResourceLoaded) {
      return;
    }

    if (isDocumentContentLoading || documentContent?.documentAvailable === false) {
      return;
    }

    if (loadedDocumentIdRef.current === documentId) {
      return;
    }

    let cancelled = false;
    let retryTimerId: number | null = null;

    async function loadPdf(retryCount = 0) {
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

        if (typeof viewer.unload === 'function') {
          try {
            viewer.unload();
          } catch {
            // Ignore unload failures and continue with a clean load attempt.
          }
        }

        await new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => resolve());
        });

        if (cancelled) {
          return;
        }

        viewer.load(bytes, '');
        loadedDocumentIdRef.current = documentId;
        setDocumentLoadError(null);
      } catch (error) {
        if (!cancelled) {
          if (retryCount < 1) {
            retryTimerId = window.setTimeout(() => {
              if (!cancelled) {
                void loadPdf(retryCount + 1);
              }
            }, 250);

            return;
          }

          const message = error instanceof Error ? error.message : 'Unable to load the document file stream.';
          setDocumentLoadError(message);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;

      if (retryTimerId !== null) {
        window.clearTimeout(retryTimerId);
      }
    };
  }, [documentId, documentContent, isDocumentContentLoading, viewerResourceLoaded]);

  if (documentLoadError || documentContent?.documentAvailable === false) {
    console.log(documentLoadError);
    console.log(documentContent);
    return <WorkspaceViewerLoadFailed />;
  }

  return (
    <div className="review-workspace__viewer-shell" aria-label={`${documentName} PDF viewer`}>
      <PdfViewerComponent
        ref={viewerRef}
        id="review-workspace-pdf"
        style={{ width: '100%', height: '100%' }}
        enableNavigationToolbar={false}
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        resourceUrl={pdfViewerResourceUrl ?? 'https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib'}
        resourcesLoaded ={() => setViewerResourceLoaded(true)}
        documentLoad={handleDocumentLoad}
        annotationSelect={handleAnnotationSelect}
      >
        <Inject services={[Toolbar, Magnification, Navigation,Annotation,FormDesigner,FormFields]} />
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
  );
}
