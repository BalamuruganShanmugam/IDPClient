import { useCallback, useEffect, useRef, useState } from 'react';
import { Inject, PdfViewerComponent, Annotation, FormFields, LinkAnnotation, Magnification, Navigation, Toolbar } from '@syncfusion/ej2-react-pdfviewer';
import type { ExtractedFieldDto } from '@/features/documents/models';
import { getFieldAccentColor, getPageSize, toAnnotationBounds, type CoordinateUnit } from '@/features/review-workspace/services/AnnotationMappingService';
import { navigateToPage } from '@/features/review-workspace/services/DocumentNavigationService';
import { authorizationHeader } from '@/services/httpBase';
import { useDocumentDownload } from './documentWorkspaceHelpers';

const rawPdfViewerResourceUrl = import.meta.env.VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL as string | undefined;
const pdfViewerResourceUrl = rawPdfViewerResourceUrl && rawPdfViewerResourceUrl.trim() !== '' ? rawPdfViewerResourceUrl : undefined;

export type FieldLocation = { pageNumber: number; x: number; y: number; width: number; height: number };

/** Resolves a field's region from the extraction payload (box or polygon); never fabricates coordinates. */
export function resolveFieldLocation(field: ExtractedFieldDto): FieldLocation | null {
  const region = field.locationMetadata ?? field.boundingBox ?? null;
  const pageNumber = region?.pageNumber ?? field.pageNumber;
  if (!(pageNumber > 0)) return null;
  const points = region?.points ?? field.polygon ?? undefined;
  if (points && points.length >= 3) {
    const xs = points.map((pt) => pt.x);
    const ys = points.map((pt) => pt.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { pageNumber, x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }
  if (region && [region.x, region.y, region.width, region.height].every((v) => typeof v === 'number' && Number.isFinite(v)) && (region.width ?? 0) > 0 && (region.height ?? 0) > 0) {
    return { pageNumber, x: region.x as number, y: region.y as number, width: region.width as number, height: region.height as number };
  }
  return null;
}

type PdfViewerApi = {
  annotationCollection?: Array<{ annotationId?: string; customData?: { fieldId?: string } }>;
  annotation?: { addAnnotation: (type: string, settings: Record<string, unknown>) => void; selectAnnotation: (id: string) => void };
  navigation?: { goToPage: (page: number) => void };
  textSearch?: { searchText: (text: string, caseSensitive: boolean) => void; cancelTextSearch?: () => void };
};

export function getPdfViewer(): PdfViewerApi | undefined {
  return (document.getElementById('document-viewer-pdf') as unknown as { ej2_instances?: PdfViewerApi[] } | null)?.ej2_instances?.[0];
}

type DocumentLoad = { status: 'loading' } | { status: 'ready'; data: string } | { status: 'error'; message: string };

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Downloads the original file with the bearer token before the PDF viewer is initialised. The viewer cannot send an
 * Authorization header when it loads a URL itself, so it is given the downloaded content instead.
 */
export function useDocumentAvailability(documentUrl: string | undefined) {
  const [state, setState] = useState<DocumentLoad>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!documentUrl) {
      setState({ status: 'error', message: 'The document download URL is not available.' });
      return undefined;
    }
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetch(documentUrl, { signal: controller.signal, headers: authorizationHeader() })
      .then(async (response) => {
        if (!response.ok) {
          setState({ status: 'error', message: `The server responded with status ${response.status}.` });
          return;
        }
        const data = await blobToDataUrl(await response.blob());
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState({ status: 'error', message: 'The document request failed.' });
      });
    return () => controller.abort();
  }, [documentUrl, attempt]);

  return { state, retry: () => setAttempt((value) => value + 1) };
}

export type AnnotatedField = { id: string; name: string; location: FieldLocation | null };

export function PdfViewerSurface({ documentUrl, documentId, documentName, onTextSelected, fields, coordinateUnit, selectedFieldId, onFieldSelect }: {
  documentUrl?: string;
  documentId?: string;
  documentName: string;
  onTextSelected: (text: string) => void;
  fields: AnnotatedField[];
  /** Declared by the server. When absent no annotation is drawn: the unit is never guessed. */
  coordinateUnit?: CoordinateUnit;
  selectedFieldId?: string;
  onFieldSelect: (fieldId: string) => void;
}) {
  const { state, retry } = useDocumentAvailability(documentUrl);
  const dl = useDocumentDownload(documentId, documentName);
  const annotationIds = useRef(new Map<string, string>());
  const loaded = useRef(false);

  const selectAnnotation = useCallback((fieldId: string, pageNumber?: number) => {
    const viewer = getPdfViewer();
    if (!viewer) return;
    try {
      if (pageNumber) navigateToPage(viewer, pageNumber);
      let id = annotationIds.current.get(fieldId);
      if (!id) id = viewer.annotationCollection?.find((a) => a.customData?.fieldId === fieldId)?.annotationId;
      if (id) viewer.annotation?.selectAnnotation(id);
    } catch {
      // viewer not ready
    }
  }, []);

  const handleDocumentLoad = (args: { pageData?: unknown }) => {
    const viewer = getPdfViewer();
    const map = new Map<string, string>();
    try {
      fields.forEach((field) => {
        const loc = field.location;
        if (!loc || !viewer?.annotation || !coordinateUnit) return;
        const bounds = toAnnotationBounds(loc, coordinateUnit, getPageSize(args?.pageData, loc.pageNumber));
        if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
        viewer.annotation.addAnnotation('Rectangle', {
          offset: { x: bounds.left, y: bounds.top },
          pageNumber: loc.pageNumber,
          width: bounds.width,
          height: bounds.height,
          strokeColor: getFieldAccentColor(field.id),
          thickness: 1,
          isLock: true,
          allowedInteractions: ['Select'],
          subject: field.name,
          customData: { fieldId: field.id },
        });
        const added = viewer.annotationCollection?.[viewer.annotationCollection.length - 1];
        if (added?.annotationId) map.set(field.id, added.annotationId);
      });
    } catch {
      // annotation mapping must never block document viewing
    }
    annotationIds.current = map;
    loaded.current = true;
    const current = fields.find((f) => f.id === selectedFieldId);
    if (current?.location) selectAnnotation(current.id, current.location.pageNumber);
  };

  useEffect(() => {
    annotationIds.current = new Map();
    loaded.current = false;
  }, [documentUrl]);

  useEffect(() => {
    if (!loaded.current || !selectedFieldId) return undefined;
    const field = fields.find((f) => f.id === selectedFieldId);
    if (!field?.location) return undefined;
    selectAnnotation(field.id, field.location.pageNumber);
    const timer = window.setTimeout(() => selectAnnotation(field.id, field.location?.pageNumber), 250);
    return () => window.clearTimeout(timer);
  }, [selectedFieldId, fields, selectAnnotation]);

  const handleAnnotationSelect = (args: { annotation?: { customData?: { fieldId?: string } }; annotationId?: string }) => {
    let fieldId = args.annotation?.customData?.fieldId;
    if (!fieldId && args.annotationId) fieldId = [...annotationIds.current.entries()].find(([, id]) => id === args.annotationId)?.[0];
    if (fieldId && fieldId !== selectedFieldId) onFieldSelect(fieldId);
  };

  if (state.status === 'loading') {
    return <div className="document-viewer__pdf-shell document-viewer__pdf-shell--loading" role="status" aria-label="Loading document"><div className="document-viewer__skeleton-panel" /></div>;
  }

  if (state.status === 'error') {
    return (
      <div className="document-viewer__pdf-shell document-viewer__pdf-error" role="alert">
        <h3>Unable to load document.</h3>
        <p className="muted">The original file could not be retrieved.</p>
        <div className="document-viewer__command-bar">
          <button type="button" className="button" onClick={retry}>Retry</button>
          {documentUrl ? <button type="button" className="secondary-button" disabled={dl.downloading} aria-busy={dl.downloading} onClick={() => void dl.download()}>{dl.downloading ? 'Downloading…' : 'Download Original'}</button> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="document-viewer__pdf-shell" aria-label={`${documentName} PDF viewer`}>
      <PdfViewerComponent
        id="document-viewer-pdf"
        style={{ height: '100%', minHeight: '72vh' }}
        documentPath={state.data}
        enableNavigationToolbar={false}
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        resourceUrl={pdfViewerResourceUrl ?? 'https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib'}
        documentLoad={handleDocumentLoad}
        annotationSelect={handleAnnotationSelect}
        textSelectionEnd={(args: { textContent?: string }) => { if (args?.textContent) onTextSelected(args.textContent); }}
      >
        <Inject services={[Toolbar, Magnification, Navigation, LinkAnnotation, Annotation, FormFields]} />
      </PdfViewerComponent>
    </div>
  );
}
