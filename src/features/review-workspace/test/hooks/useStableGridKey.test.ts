import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStableGridKey } from '../../hooks/useStableGridKey';

describe('useStableGridKey', () => {
  it('keeps the previous key while placeholder (old) rows are shown, then switches once with the real data', () => {
    const { result, rerender } = renderHook(({ key, placeholder }) => useStableGridKey(key, placeholder), {
      initialProps: { key: 'NeedsReview-1', placeholder: false },
    });
    expect(result.current).toBe('NeedsReview-1');

    // User switches the filter: new key, but the old rows are still shown -> no rebuild yet.
    rerender({ key: 'Approved-1', placeholder: true });
    expect(result.current).toBe('NeedsReview-1');

    // Real data arrives: exactly one rebuild with the new key.
    rerender({ key: 'Approved-2', placeholder: false });
    expect(result.current).toBe('Approved-2');
  });

  it('follows a background refresh of the same filter (data timestamp changes) so the grid still rebuilds', () => {
    const { result, rerender } = renderHook(({ key, placeholder }) => useStableGridKey(key, placeholder), {
      initialProps: { key: 'NeedsReview-1', placeholder: false },
    });
    rerender({ key: 'NeedsReview-2', placeholder: false });
    expect(result.current).toBe('NeedsReview-2');
  });
});
