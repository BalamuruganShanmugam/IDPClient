import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ReviewOutcomeNotice } from '../../components/ReviewOutcomeNotice';

afterEach(cleanup);

function Where() {
  const loc = useLocation();
  return <span data-testid="where">{`${loc.pathname}${loc.search}|${JSON.stringify(loc.state)}`}</span>;
}
const renderAt = (state: unknown, path = '/reviews/queue?status=NeedsReview') => render(
  <MemoryRouter initialEntries={[{ pathname: path.split('?')[0], search: path.includes('?') ? `?${path.split('?')[1]}` : '', state }]}>
    <Routes><Route path="/reviews/queue" element={<><ReviewOutcomeNotice /><Where /></>} /></Routes>
  </MemoryRouter>,
);

describe('ReviewOutcomeNotice', () => {
  it('shows the success message that arrived in the router state', async () => {
    renderAt({ notice: { tone: 'success', message: 'Document completed successfully.' } });
    expect(await screen.findByRole('status')).toHaveTextContent('Document completed successfully.');
  });
  it('shows nothing when there is no notice', () => {
    renderAt(null);
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('is consumed: removed from history (so reload / Back does not repeat it) while the URL stays', async () => {
    renderAt({ notice: { tone: 'success', message: 'Document rejected successfully.' } });
    await screen.findByRole('status');
    const where = screen.getByTestId('where').textContent;
    expect(where).toContain('/reviews/queue?status=NeedsReview');
    expect(where).not.toContain('notice');
    // still visible after the state was cleared
    expect(screen.getByRole('status')).toHaveTextContent('Document rejected successfully.');
  });
  it('can be dismissed', async () => {
    renderAt({ notice: { tone: 'success', message: 'Document completed successfully.' } });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
