import { Input } from '@syncfusion/ej2-inputs';

// Workaround for a Syncfusion bug (ej2-inputs, input.js): in React mode `Input.destroy` sets its private `resizeHandlers`
// map to null once a textbox is torn down, but the resize handlers of the other inputs stay registered and later call
// `resizeHandlers.delete(...)` -> "Cannot read properties of null (reading 'delete')" on the next window resize.
// `Input.setValue(..., reactMode = true)` recreates the map when it is missing, so we do that at the start of every
// resize, before Syncfusion's own listeners (they are registered later and run after this one).
let installed = false;

export function ensureInputResizeHandlers(): void {
  Input.setValue('', document.createElement('input'), 'Never', false, true);
}

export function installInputResizeGuard(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('resize', ensureInputResizeHandlers);
}
