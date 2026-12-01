import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderConfidenceCell, renderStatusCell, renderUpdatedCell } from '../../pages/ReviewQueuePage';
import type { ReviewQueueItemViewModel } from '../../mappers/reviewMappers';

const row = (overrides: Partial<ReviewQueueItemViewModel> = {}) =>
  ({ id: 'R1', name: 'a.pdf', confidencePct: 92, status: 'NeedsReview', updatedAt: '2026-10-15T10:00:00.000Z', ...overrides }) as ReviewQueueItemViewModel;

describe('review queue grid cells', () => {
  it('render a non-empty confidence, status and updated value for every status', () => {
    ['NeedsReview', 'InReview', 'Approved', 'Rejected'].forEach((status) => {
      const { container, unmount } = render(<>{renderConfidenceCell(row({ status } as never))}{renderStatusCell(row({ status } as never))}{renderUpdatedCell(row())}</>);
      expect(container.querySelectorAll('span').length).toBe(3);
      container.querySelectorAll('span').forEach((cell) => expect(cell.textContent?.trim()).not.toBe(''));
      unmount();
    });
    render(renderConfidenceCell(row({ confidencePct: 40 })));
    expect(screen.getByText(/40%/)).toBeInTheDocument();
  });

  it('shows Not Available, not 0% Low, when the server sent no confidence', () => {
    const { container } = render(renderConfidenceCell(row({ confidencePct: null })));
    expect(container).toHaveTextContent('Not Available');
    expect(container).not.toHaveTextContent('0%');
  });

  it('still renders a real 0% as 0% Low', () => {
    const { container } = render(renderConfidenceCell(row({ confidencePct: 0 })));
    expect(container).toHaveTextContent('0% · Low');
  });
});
