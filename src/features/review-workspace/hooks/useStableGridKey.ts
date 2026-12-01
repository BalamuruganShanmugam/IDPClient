import { useRef } from 'react';

/**
 * Key for a grid that must be rebuilt when new data arrives (Syncfusion template cells can stay empty if the
 * rows are only patched). While the next result is still loading, the previous key is kept, so the grid is
 * rebuilt once with the real rows instead of twice (once with the old rows under the new filter, once with
 * the new rows) which showed up as a flash on every filter switch.
 */
export function useStableGridKey(liveKey: string, isPlaceholderData: boolean): string {
  const committed = useRef(liveKey);
  if (!isPlaceholderData) committed.current = liveKey;
  return committed.current;
}
