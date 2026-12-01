import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { store } from '@/store';
import { ProcessingStatusPage } from '../pages/ProcessingStatusPage';

vi.mock('../processingStatus.service', () => ({
  getProcessingStatus: vi.fn(async (documentId: string) => ({
    documentId,
    documentName: 'invoice-1001.pdf',
    currentStage: 'Workflow / Approval',
    status: 'Completed',
    progress: 100,
    confidence: 96,
    startTime: '2026-10-11T09:30:00.000Z',
    lastUpdated: '2026-10-11T10:15:00.000Z',
    durationLabel: '45m',
    messages: ['OCR complete', 'Validation passed'],
    stages: [
      { key: 'Upload', label: 'Upload', state: 'completed' },
      { key: 'Workflow / Approval', label: 'Workflow / Approval', state: 'completed' },
    ],
    metrics: {
      ocrConfidence: 95,
      classificationConfidence: 94,
      extractionConfidence: 96,
      validationStatus: 'Passed',
    },
  })),
}));

describe('ProcessingStatusPage', () => {
  it('renders the processing lifecycle view with accessible progress information', async () => {
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/documents/INV001/status']}>
          <Routes>
            <Route path="/documents/:documentId/status" element={<ProcessingStatusPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByRole('heading', { name: /processing status/i })).toBeInTheDocument();
    expect(await screen.findByText('invoice-1001.pdf')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /invoice-1001.pdf processing progress/i })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('button', { name: /refresh status/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open extraction/i })).toBeInTheDocument();
  });
});
