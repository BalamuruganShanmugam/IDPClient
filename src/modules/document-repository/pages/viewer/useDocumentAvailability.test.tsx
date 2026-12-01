import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_KEY } from '@/services/httpBase';

vi.mock('@syncfusion/ej2-react-pdfviewer', () => ({
  PdfViewerComponent: () => null,
  Inject: () => null,
  Annotation: {}, BookmarkView: {}, FormFields: {}, LinkAnnotation: {}, Magnification: {}, Navigation: {}, Print: {}, ThumbnailView: {}, TextSearch: {}, Toolbar: {},
}));

import { useDocumentAvailability } from './PdfViewerSurface';

describe('useDocumentAvailability', () => {
  beforeEach(() => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'tok-123');
  });
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('sends the bearer token and returns the file content for the viewer', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }) });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useDocumentAvailability('/api/v1/documents/1/download'));

    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).toEqual({ Authorization: 'Bearer tok-123' });
    expect(result.current.state).toMatchObject({ status: 'ready', data: expect.stringContaining('data:application/pdf;base64,') });
  });

  it('reports the status when the server rejects the request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));

    const { result } = renderHook(() => useDocumentAvailability('/api/v1/documents/1/download'));

    await waitFor(() => expect(result.current.state.status).toBe('error'));
    expect(result.current.state).toMatchObject({ message: 'The server responded with status 401.' });
  });
});
