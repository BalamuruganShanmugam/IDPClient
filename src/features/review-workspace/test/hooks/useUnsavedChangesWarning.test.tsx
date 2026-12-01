import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';

const fire = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('unsaved changes warning', () => {
  it('asks the browser to confirm leaving only while there are unsaved edits', () => {
    const { rerender } = renderHook(({ dirty }) => useUnsavedChangesWarning(dirty), { initialProps: { dirty: false } });
    expect(fire()).toBe(false);
    rerender({ dirty: true });
    expect(fire()).toBe(true);
    rerender({ dirty: false });
    expect(fire()).toBe(false);
  });
  it('removes the listener on unmount', () => {
    const { unmount } = renderHook(() => useUnsavedChangesWarning(true));
    unmount();
    expect(fire()).toBe(false);
  });
});
