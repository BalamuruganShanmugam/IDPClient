// WP-CS004R-03: additive sourceUrl exception on DocumentViewerService.loadDocument.
import { describe, expect, it, vi } from 'vitest';

describe('DocumentViewerService.loadDocument sourceUrl (A1)', () => {
  it('loads from sourceUrl when provided', async () => {
    const fetchMock = vi.fn(async () => new Response('%PDF-1.4 bytes', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { loadDocument } = await import('../../services/DocumentViewerService');
    await loadDocument('DOC001', 'https://files.example.com/reviews/r-1/document');
    expect(fetchMock).toHaveBeenCalledWith('https://files.example.com/reviews/r-1/document', expect.anything());
    vi.unstubAllGlobals();
  });

  it('keeps legacy /file route when sourceUrl absent (characterization preserved)', async () => {
    const fetchMock = vi.fn(async () => new Response('%PDF-1.4 bytes', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { loadDocument } = await import('../../services/DocumentViewerService');
    await loadDocument('DOC001');
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/v1/documents/DOC001/file'), expect.anything());
    vi.unstubAllGlobals();
  });
});