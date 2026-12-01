import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHoldHeight } from '../../hooks/useHoldHeight';

type ObserverCallback = () => void;
let callbacks: ObserverCallback[] = [];

beforeEach(() => {
  callbacks = [];
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: ObserverCallback) { callbacks.push(cb); }
    observe() {}
    disconnect() {}
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function Probe({ k }: { k: string }) {
  const hold = useHoldHeight<HTMLDivElement>(k);
  return <div ref={hold.ref} data-testid="box" style={hold.style} />;
}

function setHeight(el: HTMLElement, height: number) {
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height });
}

describe('useHoldHeight', () => {
  it('holds the previous height when the key changes, then releases it', () => {
    const { getByTestId, rerender } = render(<Probe k="a" />);
    const box = getByTestId('box');
    setHeight(box, 640);
    act(() => callbacks.forEach((cb) => cb())); // settled height recorded
    expect(box.style.minHeight).toBe('');

    rerender(<Probe k="b" />); // grid is rebuilt
    expect(box.style.minHeight).toBe('640px');

    setHeight(box, 90); // collapsed header-only frame must not overwrite the held height
    act(() => callbacks.forEach((cb) => cb()));
    expect(box.style.minHeight).toBe('640px');

    act(() => { vi.advanceTimersByTime(600); });
    expect(box.style.minHeight).toBe('');
  });

  it('does nothing when the key is unchanged or no height has been measured yet', () => {
    const { getByTestId, rerender } = render(<Probe k="a" />);
    rerender(<Probe k="a" />);
    expect(getByTestId('box').style.minHeight).toBe('');
    rerender(<Probe k="b" />); // nothing measured yet
    expect(getByTestId('box').style.minHeight).toBe('');
  });
});
