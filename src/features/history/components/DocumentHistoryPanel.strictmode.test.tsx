import { StrictMode } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DocumentHistoryPanel } from './DocumentHistoryPanel';

vi.mock('../hooks/useDocumentHistory', () => ({
  useDocumentHistory: () => ({ allEvents: [], events: [], isLoading: false, isError: false, isFetching: false, refetch: vi.fn() }),
}));

window.matchMedia = window.matchMedia ?? ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false }) as MediaQueryList);

describe('DocumentHistoryPanel', () => {
  it('does not close itself when mounted already open under StrictMode', () => {
    const onClose = vi.fn();
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter><DocumentHistoryPanel documentId="DOC1" open onClose={onClose} /></MemoryRouter>
        </QueryClientProvider>
      </StrictMode>,
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(document.getElementById('shared-history-sidebar')).not.toBeNull();
  });

  it('stays open when clicking inside a popup rendered outside the sidebar, and closes on backdrop click', () => {
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DocumentHistoryPanel documentId="DOC1" open onClose={onClose} /></MemoryRouter>
      </QueryClientProvider>,
    );
    // Dropdown / date-range / export popups are appended to document.body, outside #shared-history-sidebar.
    const popup = document.createElement('div');
    popup.className = 'e-popup e-ddl';
    document.body.appendChild(popup);
    fireEvent.mouseDown(popup);
    fireEvent.mouseDown(document.body);
    expect(onClose).not.toHaveBeenCalled();

    const overlay = document.createElement('div');
    overlay.className = 'e-sidebar-overlay';
    document.body.appendChild(overlay);
    fireEvent.mouseDown(overlay);
    expect(onClose).toHaveBeenCalledTimes(1);
    popup.remove();
    overlay.remove();
  });
});
