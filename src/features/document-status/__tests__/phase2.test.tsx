import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { StatusBadge } from '../StatusBadge';
import { ProgressBar } from '../ProgressBar';
import { ProgressSummary } from '../ProgressSummary';
import { LifecycleIndicator } from '../LifecycleIndicator';
import { ProcessingFailedView } from '@/features/processing/ProcessingFailedView';
import { resolveProgress, toLifecycleState } from '@/models/LifecycleState';
import { statusRetryDelay } from '@/hooks/useDocumentStatusQuery';
import { mapDocumentStatus } from '@/services/DocumentStatusService';
import type { DocumentStatusDto } from '@/models/DocumentStatusDto';

const failed: DocumentStatusDto = { documentId: 'd', status: 'Failed', currentStage: 'ExtractionProcessing', progress: 75, failureCode: 'EXTRACTION_FAILED', failureReason: 'Extraction process failed.', lastUpdatedUtc: '2026-10-20T10:15:30Z' };
const renderFailed = (s = failed) => render(<MemoryRouter><ProcessingFailedView status={s} documentName="a.pdf" /></MemoryRouter>);

describe('Lifecycle mapping (AC-13)', () => {
  it.each([['Queued', 0], ['ClassificationProcessing', 50], ['ExtractionProcessing', 75], ['ExtractionCompleted', 100]])('%s -> %i%%', (stage, pct) => {
    expect(resolveProgress(undefined, stage)).toBe(pct);
  });
  it('backend progress wins', () => expect(resolveProgress(60, 'ExtractionProcessing')).toBe(60));
  it('maps statuses', () => {
    expect(toLifecycleState('ReviewRequired')).toBe('ReviewRequired');
    expect(toLifecycleState('Processing', 'ExtractionCompleted')).toBe('ReviewRequired');
  });
});

describe('Polling (AC-15)', () => {
  it('backoff 5/10/20/40s capped 60s', () => {
    expect([0, 1, 2, 3].map(statusRetryDelay)).toEqual([5000, 10000, 20000, 40000]);
    expect(statusRetryDelay(10)).toBe(60000);
  });
  it('status mapper reads failure fields', () => {
    const dto = mapDocumentStatus('d', { status: 'Failed', currentStage: 'ExtractionProcessing', failureCode: 'X', failureReason: 'R' });
    expect(dto.failureCode).toBe('X');
    expect(dto.failureReason).toBe('R');
  });
});

describe('Failed view (AC-12)', () => {
  it('AC-12.1 shows heading, name, reason, code, updated', () => {
    renderFailed();
    expect(screen.getByRole('heading', { name: 'Document Processing Failed' })).toBeInTheDocument();
    expect(screen.getByText('a.pdf')).toBeInTheDocument();
    expect(screen.getByText('Extraction process failed.')).toBeInTheDocument();
    expect(screen.getByText(/EXTRACTION_FAILED/)).toBeInTheDocument();
    expect(screen.getByText(/Last Updated/)).toBeInTheDocument();
  });
  it('AC-12.4 fallback, no undefined/null', () => {
    const { container } = renderFailed({ ...failed, failureReason: undefined, failureCode: undefined, lastUpdatedUtc: undefined });
    expect(container.textContent).toContain('Document processing failed. Please contact administrator.');
    expect(container.textContent).not.toMatch(/undefined|null/);
  });
  it('AC-12.5 only Back To Repository, no Retry', () => {
    renderFailed();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Back To Repository' })).toBeInTheDocument();
    expect(screen.queryByText(/retry/i)).toBeNull();
  });
  it('failed bar never 100%', () => {
    renderFailed({ ...failed, progress: 100 });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '99');
  });
  it('renders reason as text, not HTML', () => {
    const { container } = renderFailed({ ...failed, failureReason: '<b>x</b>' });
    expect(container.querySelector('.failure-summary-card__reason b')).toBeNull();
  });
});

describe('Components & accessibility', () => {
  it('ProgressBar aria values', () => {
    render(<ProgressBar value={75} stageLabel="Extraction Processing" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '75');
    expect(bar).toHaveAttribute('aria-valuetext', 'Extraction Processing, 75%');
  });
  it.each([
    ['Processing', '🔵'], ['ReviewRequired', '🟡'], ['InReview', '🟦'], ['Completed', '🟢'], ['Rejected', '🔴'], ['Failed', '🔴'],
  ] as const)('StatusBadge %s uses the V1 colour icon %s', (state, icon) => {
    const { container } = render(<StatusBadge state={state} />);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent(icon);
  });
  it.each(['Queued', 'Processing', 'ReviewRequired', 'InReview', 'Approved', 'Completed', 'Rejected', 'Failed'] as const)('StatusBadge %s has icon + text + label', (s) => {
    const { container } = render(<StatusBadge state={s} />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByLabelText(/^Status: /)).toBeInTheDocument();
  });
  it('LifecycleIndicator marks current step', () => {
    render(<LifecycleIndicator stage="ExtractionProcessing" />);
    expect(screen.getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'step')).toHaveLength(1);
  });
});
