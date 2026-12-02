import { createRef } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const show = vi.fn();
vi.mock('@syncfusion/ej2-react-notifications', async () => {
  const React = await import('react');
  class ToastComponent extends React.Component { show = show; render() { return null; } }
  return { ToastComponent };
});

import { SCHEMA_TOAST_TIMEOUT_MS, SchemaToast, type SchemaToastHandle } from '../components/SchemaToast';

describe('SchemaToast', () => {
  it('closes every Schemas tab popup after 3 seconds (create, edit, delete, status, import)', () => {
    const ref = createRef<SchemaToastHandle>();
    render(<SchemaToast ref={ref} />);
    ref.current?.show('Success', 'Schema Deleted', 'Schema package was removed successfully.');
    ref.current?.show('Warning', 'Schema Activation Blocked', 'Add a field first.');
    ref.current?.show('Error', 'Operation Failed', 'Unable to update schema status.');
    expect(SCHEMA_TOAST_TIMEOUT_MS).toBe(3000);
    expect(show.mock.calls.map(([model]) => model.timeOut)).toEqual([3000, 3000, 3000]);
  });
});
