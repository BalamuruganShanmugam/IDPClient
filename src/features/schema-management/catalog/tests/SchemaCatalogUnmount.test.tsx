import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

// Uses the real Syncfusion Grid, Switch and SplitButton on purpose: the mocked controls used by the other
// catalog tests cannot show DOM-ownership errors such as removeChild failures when the catalog unmounts.
vi.mock('../../workspace/SchemaPackageEditor', () => ({
  SchemaPackageEditor: ({ onClose }: { onClose: () => void }) => <section role="region" aria-label="Schema editor"><button type="button" onClick={onClose}>← Schemas</button></section>,
}));

import { SchemaCatalogGrid } from '../components/SchemaCatalogGrid';

describe('SchemaCatalogGrid with real Syncfusion controls', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  let errors: unknown[][];
  beforeEach(() => {
    server = installFakeSchemaServer();
    errors = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { errors.push(args); });
  });
  afterEach(() => { server.restore(); vi.restoreAllMocks(); });

  const isDomError = () => errors.some((args) => String(args[0]).includes('removeChild') || String(args[0]).includes('NotFoundError'));

  it('opens the editor from Edit and returns to the catalog without a DOM error', async () => {
    render(<SchemaCatalogGrid />);
    await screen.findByRole('heading', { name: 'Schema Catalog' });
    await waitFor(() => expect(document.querySelectorAll('.e-split-btn-wrapper').length).toBeGreaterThan(0));
    const edit = document.querySelector('.schema-catalog__actions .e-split-btn-wrapper .e-btn') as HTMLButtonElement;
    expect(edit).toBeTruthy();
    fireEvent.click(edit);
    expect(await screen.findByRole('region', { name: 'Schema editor' })).toBeInTheDocument();
    // The catalog is hidden, not removed, while the editor is open.
    expect(screen.queryByRole('heading', { name: 'Schema Catalog' })).not.toBeInTheDocument();
    expect(document.querySelector('.e-split-btn-wrapper')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Schemas' }));
    await screen.findByRole('heading', { name: 'Schema Catalog' });
    expect(isDomError()).toBe(false);
  });

  it('unmounts the catalog cleanly', async () => {
    const { unmount } = render(<SchemaCatalogGrid />);
    await screen.findByRole('heading', { name: 'Schema Catalog' });
    await waitFor(() => expect(document.querySelectorAll('.e-split-btn-wrapper').length).toBeGreaterThan(0));
    expect(() => unmount()).not.toThrow();
    expect(isDomError()).toBe(false);
  });
});
