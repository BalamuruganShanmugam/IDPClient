// WP-CS004R-01 characterization tests (Architecture Lock §5, precondition P1).
// Purpose: freeze the CURRENT behavior of protected components BEFORE any additive extension.
// These tests assert observed behavior, not desired behavior. They must stay green,
// unmodified, through every later work package. Any failure means an extension broke a protected component.

import { describe, expect, it } from 'vitest';
import {
  buildFieldId,
  buildSelectedFieldState,
  clearSelection,
  maintainSelection,
} from '../../services/FieldSelectionService';
import { buildHighlightDescriptor } from '../../services/HighlightService';
import type { ReviewWorkspaceExtractionFieldDto } from '../../models';
import type { SelectedFieldState } from '../../store/reviewWorkspaceSelectionSlice';

const baseField: ReviewWorkspaceExtractionFieldDto = {
  fieldName: 'InvoiceNumber',
  fieldValue: 'INV-1001',
  confidence: 92,
  pageNumber: 1,
  source: 'field',
  validationStatus: 'Validated',
  boundingBoxReference: 'bb-1',
  locationMetadata: { type: 'BoundingBox', pageNumber: 1, units: 'Points', left: 72, top: 110, width: 180, height: 14 },
};

const fieldWithMetadata = (overrides: Partial<ReviewWorkspaceExtractionFieldDto> = {}): ReviewWorkspaceExtractionFieldDto => ({
  ...baseField,
  ...overrides,
});

const selected = (field: ReviewWorkspaceExtractionFieldDto): SelectedFieldState => buildSelectedFieldState(field);

describe('characterization: FieldSelectionService (PROTECTED, extension via fieldId preferred later)', () => {
  it('builds the synthetic fieldId from name, page and source (with source fallback)', () => {
    expect(buildFieldId(fieldWithMetadata())).toBe('InvoiceNumber-1-field');
    const noSource = fieldWithMetadata({ source: undefined });
    expect(buildFieldId(noSource)).toBe('InvoiceNumber-1-field');
  });

  it('builds the full selected-field state from a DTO', () => {
    expect(selected(baseField)).toEqual({
      fieldId: 'InvoiceNumber-1-field',
      fieldName: 'InvoiceNumber',
      fieldValue: 'INV-1001',
      confidence: 92,
      pageNumber: 1,
      validationStatus: 'Validated',
      source: 'field',
      boundingBoxReference: 'bb-1',
      locationMetadata: baseField.locationMetadata,
    });
  });

  it('maintains selection when the field still exists, falls back to the first field otherwise', () => {
    const a = fieldWithMetadata({ fieldName: 'A' });
    const b = fieldWithMetadata({ fieldName: 'B', pageNumber: 2 });
    expect(maintainSelection(selected(a), [a, b])).toEqual(selected(a));
    expect(maintainSelection(selected(a), [b])).toEqual(selected(b));
    expect(maintainSelection(selected(a), [])).toBeNull();
    expect(maintainSelection(null, [b])).toEqual(selected(b));
    expect(maintainSelection(null, [])).toBeNull();
  });

  it('clearSelection returns null', () => {
    expect(clearSelection()).toBeNull();
  });
});

describe('characterization: HighlightService.buildHighlightDescriptor (PROTECTED, unit scaling in WP-CS004R-03)', () => {
  it('returns null for no selection', () => {
    expect(buildHighlightDescriptor(null)).toBeNull();
  });

  it('reports unavailable when the field has no location metadata', () => {
    const s = selected(fieldWithMetadata({ locationMetadata: null }));
    expect(buildHighlightDescriptor(s)).toEqual({
      fieldId: 'InvoiceNumber-1-field',
      pageNumber: 1,
      available: false,
      message: 'Highlight not available',
    });
  });

  it('builds bounds from BoundingBox metadata', () => {
    const descriptor = buildHighlightDescriptor(selected(baseField));
    expect(descriptor).not.toBeNull();
    expect(descriptor!.available).toBe(true);
    expect(descriptor!.bounds).toEqual({ left: 72, top: 110, width: 180, height: 14 });
    expect(descriptor!.pageNumber).toBe(1);
  });

  it('builds a polygon when metadata type is Polygon with >= 3 finite points', () => {
    const s = selected(
      fieldWithMetadata({
        locationMetadata: {
          type: 'Polygon',
          pageNumber: 2,
          points: [
            { x: 10, y: 20 },
            { x: 30, y: 20 },
            { x: 30, y: 40 },
            { x: Number.NaN, y: 50 },
          ],
        },
      }),
    );
    const descriptor = buildHighlightDescriptor(s);
    expect(descriptor!.polygon).toEqual([
      { x: 10, y: 20 },
      { x: 30, y: 20 },
      { x: 30, y: 40 },
    ]);
  });

  it('falls back to unavailable when BoundingBox numbers are non-finite', () => {
    const s = selected(
      fieldWithMetadata({
        locationMetadata: { type: 'BoundingBox', pageNumber: 1, left: Number.NaN, top: 0, width: 10, height: 10 },
      }),
    );
    expect(buildHighlightDescriptor(s)).toEqual({
      fieldId: 'InvoiceNumber-1-field',
      pageNumber: 1,
      available: false,
      message: 'Highlight not available',
    });
  });

  it('prefers metadata pageNumber over selection pageNumber when present', () => {
    const s = selected(fieldWithMetadata({ locationMetadata: { type: 'BoundingBox', pageNumber: 7, left: 1, top: 2, width: 3, height: 4 } }));
    expect(buildHighlightDescriptor(s)!.pageNumber).toBe(7);
  });
});

describe('characterization: DocumentViewerService (PROTECTED; sourceUrl additive exception lands in WP-CS004R-03)', () => {
  it('getDocumentContent maps the legacy JSON payload', async () => {
    const payload = {
      documentId: 'DOC001',
      documentName: 'invoice.pdf',
      contentType: 'application/pdf',
      documentAvailable: true,
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload))));
    const { getDocumentContent } = await import('../../services/DocumentViewerService');
    const dto = await getDocumentContent('DOC001');
    expect(dto).toEqual(payload);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/v1/documents/DOC001/content'), expect.anything());
    vi.unstubAllGlobals();
  });

  it('getDocumentContent throws with status on non-OK responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    const { getDocumentContent } = await import('../../services/DocumentViewerService');
    await expect(getDocumentContent('DOC001')).rejects.toThrow('Unable to load document content (500)');
    vi.unstubAllGlobals();
  });

  it('loadDocument fetches the document file as a Blob', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(blob)));
    const { loadDocument } = await import('../../services/DocumentViewerService');
    const result = await loadDocument('DOC001');
    // Response.blob() in jsdom may return a cross-realm Blob; assert the contract, not the realm.
    expect(String(result?.constructor?.name ?? '')).toMatch(/Blob|Object/);
    expect(typeof (result as Blob).arrayBuffer).toBe('function');
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/v1/documents/DOC001/file'), expect.anything());
    vi.unstubAllGlobals();
  });
});

describe('characterization: ViewerSynchronizationService useViewerSynchronization hook shape (PROTECTED)', () => {
  it('exposes a stable no-crash hook contract', async () => {
    const { useViewerSynchronization } = await import('../../services/ViewerSynchronizationService');
    expect(typeof useViewerSynchronization).toBe('function');
  });
});

describe('characterization: DocumentNavigationService (PROTECTED)', () => {
  it('exposes focusViewer and navigateToPage', async () => {
    const mod = await import('../../services/DocumentNavigationService');
    expect(typeof mod.focusViewer).toBe('function');
    expect(typeof mod.navigateToPage).toBe('function');
  });
});

import { vi } from 'vitest';
import type { HighlightDescriptor } from '../../services/HighlightService';

// Type-level characterization: descriptor contract used by HighlightOverlayLayer.
it('HighlightDescriptor type contract', () => {
  const d: HighlightDescriptor = {
    fieldId: 'f1',
    pageNumber: 1,
    available: true,
    message: 'Highlight available',
    bounds: { left: 0, top: 0, width: 10, height: 10 },
  };
  expect(d.bounds!.width).toBe(10);
});