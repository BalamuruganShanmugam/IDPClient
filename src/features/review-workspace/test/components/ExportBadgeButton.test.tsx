import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExportBadgeButton } from '../../fieldReview/ExportBadgeButton';

describe('ExportBadgeButton', () => {
  it('opens the export when the badge is clicked', async () => {
    const onOpen = vi.fn();
    render(<ExportBadgeButton status="Exported" exportId="e9" onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'View export details' }));
    expect(onOpen).toHaveBeenCalledWith('e9');
  });
  it('is a plain badge, not a button, when there is no export to open', () => {
    render(<ExportBadgeButton status="NotExported" onOpen={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Not Exported');
  });
});
