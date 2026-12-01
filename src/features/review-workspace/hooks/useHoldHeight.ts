import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

const RELEASE_MS = 500;

/**
 * Keeps an element at its previous height while its content is rebuilt (key changes). Rebuilding a Syncfusion
 * grid renders a header-only frame first, so the container collapses and the footer and page jump up and back
 * down. Holding the last measured height for a moment makes the swap visually stable.
 */
export function useHoldHeight<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  const lastHeight = useRef(0);
  const holding = useRef(false);
  const lastKey = useRef(key);
  const [heldHeight, setHeldHeight] = useState<number | undefined>(undefined);

  // Track the settled height. The grid grows after React commits (async rendering), so observe the element.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (!holding.current) lastHeight.current = node.offsetHeight;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Runs in the same commit as the key change, before paint, and before the collapsed height can be recorded.
  useLayoutEffect(() => {
    if (lastKey.current === key) return undefined;
    lastKey.current = key;
    if (lastHeight.current <= 0) return undefined;
    holding.current = true;
    setHeldHeight(lastHeight.current);
    const timer = window.setTimeout(() => {
      holding.current = false;
      setHeldHeight(undefined);
    }, RELEASE_MS);
    return () => window.clearTimeout(timer);
  }, [key]);

  const style: CSSProperties | undefined = heldHeight ? { minHeight: heldHeight } : undefined;
  return { ref, style };
}
