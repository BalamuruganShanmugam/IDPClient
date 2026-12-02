import { forwardRef, useImperativeHandle, useRef } from 'react';
import { ToastComponent } from '@syncfusion/ej2-react-notifications';

export type SchemaToastKind = 'Success' | 'Warning' | 'Error';
export type SchemaToastHandle = { show: (kind: SchemaToastKind, title: string, content: string) => void };

const CSS: Record<SchemaToastKind, string> = { Success: 'e-toast-success', Warning: 'e-toast-warning', Error: 'e-toast-danger' };
/** Every toast closes by itself after 3 seconds; the close button dismisses it sooner. */
export const SCHEMA_TOAST_TIMEOUT_MS = 3000;

/** Syncfusion Toast host: top right, close button, several toasts may be visible at once. */
export const SchemaToast = forwardRef<SchemaToastHandle>(function SchemaToast(_props, ref) {
  const toast = useRef<ToastComponent | null>(null);
  useImperativeHandle(ref, () => ({
    show: (kind, title, content) => {
      toast.current?.show({ title, content, cssClass: CSS[kind], timeOut: SCHEMA_TOAST_TIMEOUT_MS });
    },
  }));
  return <ToastComponent ref={toast} position={{ X: 'Right', Y: 'Top' }} showCloseButton newestOnTop target="body" />;
});
