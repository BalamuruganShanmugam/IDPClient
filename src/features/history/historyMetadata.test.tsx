import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DocumentHistoryEvent } from './types/HistoryModels';
import { HistoryEventCardBody } from './components/HistoryEventCard';

const event = (overrides: Partial<DocumentHistoryEvent> & { eventType: string }): DocumentHistoryEvent => ({
  documentId: 'd1',
  eventType: overrides.eventType,
  category: overrides.category ?? 'Workflow',
  description: overrides.description ?? '',
  performedBy: overrides.performedBy ?? 'System',
  timestamp: overrides.timestamp ?? '2026-10-28T10:22:00Z',
  source: overrides.source ?? 'system',
  correlationId: overrides.correlationId,
  additionalMetadata: overrides.additionalMetadata,
});

describe('history metadata rendering', () => {
  it('renders classification completed metadata', () => {
    render(<HistoryEventCardBody event={event({ eventType: 'ClassificationCompleted', category: 'Workflow', additionalMetadata: { documentType: 'Invoice', classificationConfidence: 0.62, classificationSource: 'OCR' } })} />);
    expect(screen.getByText('Document Classified')).toBeInTheDocument();
    expect(screen.getByText('Document Type')).toBeInTheDocument();
    expect(screen.getByText('Invoice')).toBeInTheDocument();
    expect(screen.getByText('Classification Confidence')).toBeInTheDocument();
    expect(screen.getByText('62%')).toBeInTheDocument();
    expect(screen.getByText('Classification Source')).toBeInTheDocument();
    expect(screen.getByText('OCR')).toBeInTheDocument();
  });

  it('renders schema assigned metadata and omits missing rows', () => {
    render(<HistoryEventCardBody event={event({ eventType: 'SchemaAssigned', category: 'Workflow', additionalMetadata: { schemaName: 'invoice', schemaVersion: '2.1.0', documentType: 'Invoice' } })} />);
    expect(screen.getByText('Schema Assigned')).toBeInTheDocument();
    expect(screen.getByText('Schema Name')).toBeInTheDocument();
    expect(screen.getByText('invoice')).toBeInTheDocument();
    // Schemas are not versioned: no version row.
    expect(screen.queryByText('Schema Version')).toBeNull();
    expect(screen.queryByText('2.1.0')).toBeNull();
    expect(screen.getByText('Document Type')).toBeInTheDocument();
    expect(screen.getByText('Invoice')).toBeInTheDocument();
  });

  it('renders backfill badge when sourced from backfill', () => {
    render(<HistoryEventCardBody event={event({ eventType: 'DocumentStatusChanged', category: 'Workflow', source: 'backfill', additionalMetadata: { from: 'Ready', to: 'Archived' } })} />);
    expect(screen.getByText('Document Status Changed')).toBeInTheDocument();
    expect(screen.getByText('Backfilled')).toBeInTheDocument();
    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('To')).toBeInTheDocument();
    expect(screen.getByText('Archived')).toBeInTheDocument();
  });
});


describe('V1 review and export event labels', () => {
  const ev = (eventType: string) => ({ documentId: 'd', eventType, category: 'Review' as const, description: '', performedBy: 'Ann', timestamp: '2026-11-13T19:30:00Z', source: 'live' });
  it.each([
    ['ReviewApproved', 'Review Completed'],
    ['ReviewRejected', 'Review Rejected'],
    ['FieldValidated', 'Field Validated'],
    ['FieldCorrected', 'Field Corrected'],
    ['ExportFailed', 'Export Failed'],
    ['ExportCompleted', 'Export Completed'],
  ])('%s renders as "%s" (never "Approved")', (type, label) => {
    render(<HistoryEventCardBody event={ev(type)} />);
    expect(screen.getByRole('heading', { name: label })).toBeInTheDocument();
  });
});
