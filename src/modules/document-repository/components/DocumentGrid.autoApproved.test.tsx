import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocumentGrid } from './DocumentGrid';
import type { RepositoryActionHandlers, RepositoryDocument } from '../types';

vi.mock('@/shared/components/SyncfusionWrappers', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Badge: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('./DocumentActions', () => ({ DocumentActions: () => null }));

const base = {
  documentId: 'd1', displayFileName: 'a.pdf', documentType: 'Invoice', documentStatus: 'Completed',
  currentStage: 'Completed', progress: 100, receivedAt: 'today', uploadedBy: 'u', confidence: 95,
} as unknown as RepositoryDocument;

const handlers = { onOpenDocument: vi.fn() } as unknown as RepositoryActionHandlers;

describe('DocumentGrid auto approval indicator', () => {
  it('shows Auto Approved only when the server says so', () => {
    const { rerender } = render(<DocumentGrid documents={[{ ...base, autoApproved: true }]} onSelectDocument={vi.fn()} {...handlers} />);
    expect(screen.getByText('Auto Approved')).toBeTruthy();
    rerender(<DocumentGrid documents={[base]} onSelectDocument={vi.fn()} {...handlers} />);
    expect(screen.queryByText('Auto Approved')).toBeNull();
  });
});
