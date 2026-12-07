import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '@/features/schema-management/test/fakeSchemaServer';
import { SchemaPackageEditor } from '@/features/schema-management/workspace/SchemaPackageEditor';
import { installInputResizeGuard } from './inputResizeGuard';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';

const withStore = { wrapper: ({ children }: { children: React.ReactNode }) => <Provider store={configureStore({ reducer: { auth: authSlice } })}>{children}</Provider> };

describe('Syncfusion input resize guard', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  afterEach(() => server?.restore());

  async function switchToMappingAndResize() {
    server = installFakeSchemaServer();
    const failures: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => { failures.push(String((args[0] as Error)?.message ?? args[0])); });
    render(<SchemaPackageEditor packageId="invoice-processing" onClose={() => undefined} />, withStore);
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    spy.mockRestore();
    return failures.filter((message) => /reading 'delete'/.test(message));
  }

  it('does not throw "reading delete" on resize after leaving the Schema tab', async () => {
    installInputResizeGuard();
    expect(await switchToMappingAndResize()).toEqual([]);
  });
});
