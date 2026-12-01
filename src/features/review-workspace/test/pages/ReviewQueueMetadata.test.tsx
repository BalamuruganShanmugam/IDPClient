import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  renderDocumentTypeCell,
  renderSchemaNameCell,
  renderSchemaVersionCell,
  renderStatusCell,
} from '../../pages/ReviewQueuePage';
import { toQueueItemViewModel, type ReviewQueueItemViewModel } from '../../mappers/reviewMappers';
import type { ReviewQueueItem } from '../../types/review';

const item = (extra: Record<string, unknown> = {}) =>
  ({
    reviewId: 'R1', documentName: 'a.pdf', reviewReason: 'LowConfidence', issueCount: 0, confidence: 0.9,
    reviewStatus: 'NeedsReview', updatedAt: '2026-10-15T10:00:00.000Z', ...extra,
  }) as unknown as ReviewQueueItem;

describe('review queue metadata mapping', () => {
  it('passes server values through the shared formatter', () => {
    const vm = toQueueItemViewModel(item({ documentType: 'Invoice', schemaName: 'invoice', schemaVersion: '2.1.0' }));
    expect([vm.documentType, vm.schemaName, vm.schemaVersion]).toEqual(['Invoice', 'invoice', '2.1.0']);
  });
  it('uses the placeholder for missing type and schema name', () => {
    const vm = toQueueItemViewModel(item({ documentType: null, schemaName: '' }));
    expect(vm.documentType).toBe('—');
    expect(vm.schemaName).toBe('—');
    expect(vm.schemaVersion).toBe('—');
  });
  it('reserves empty future fields without populating them', () => {
    const vm = toQueueItemViewModel(item());
    expect('futureValidationSummary' in vm).toBe(true);
    expect('futureConfidenceWarning' in vm).toBe(true);
    expect(vm.futureValidationSummary).toBeNull();
    expect(vm.futureConfidenceWarning).toBeNull();
  });
});

const row = (o: Partial<ReviewQueueItemViewModel> = {}) =>
  ({ id: 'R1', name: 'a.pdf', documentType: 'Invoice', schemaName: 'invoice', schemaVersion: '2.1.0', status: 'NeedsReview', statusLabel: 'Needs Review', ...o }) as ReviewQueueItemViewModel;

describe('review queue metadata cells', () => {
  it('render server values', () => {
    render(<>{renderDocumentTypeCell(row())}{renderSchemaNameCell(row())}{renderSchemaVersionCell(row())}</>);
    expect(screen.getByText('Invoice')).toBeInTheDocument();
    expect(screen.getByText('invoice')).toBeInTheDocument();
    expect(screen.getByText('2.1.0')).toBeInTheDocument();
  });
  it('render accessible placeholders for missing values', () => {
    const r = row({ documentType: '—', schemaName: '—', schemaVersion: '—' });
    const { container } = render(<>{renderDocumentTypeCell(r)}{renderSchemaNameCell(r)}{renderSchemaVersionCell(r)}</>);
    expect(screen.getByText('Document type not available')).toBeInTheDocument();
    expect(screen.getByText('Schema name not available')).toBeInTheDocument();
    // The shared formatter (S-005R F2) shows '—' for a missing version; no queue-specific override.
    expect(screen.getByText('Schema version not available')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/null|undefined/);
  });
  it('status cell shows a placeholder label when status is missing', () => {
    render(renderStatusCell(row({ statusLabel: '' })));
    expect(screen.getByLabelText('Status not available')).toHaveTextContent('—');
  });
  it('status cell shows status text', () => {
    render(renderStatusCell(row({ status: 'InReview', statusLabel: 'In Review' })));
    expect(screen.getByText('In Review')).toBeInTheDocument();
  });
});
