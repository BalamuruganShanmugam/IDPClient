import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorState } from './StateViews';

describe('ErrorState retry', () => {
  it('shows no button when there is no retry handler (existing callers are unchanged)', () => {
    render(<ErrorState title="Failed" description="Boom" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('shows Try again and calls the handler once per click', async () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Failed" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
