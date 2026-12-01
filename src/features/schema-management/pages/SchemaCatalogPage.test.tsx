import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../test/fakeSchemaServer';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { SchemaManagementGuard } from '../guards/SchemaManagementGuard';

vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ placeholder }: { placeholder?: string }) => <input aria-label={placeholder} />,
}));
vi.mock('@syncfusion/ej2-react-splitbuttons', () => ({
  SplitButtonComponent: ({ content, items, click, select }: { content?: string; items?: { id: string; text: string }[]; click?: () => void; select?: (a: { item: { id: string } }) => void }) => (
    <div><button type="button" onClick={click}>{content}</button>{items?.map((i) => <button key={i.id} type="button" onClick={() => select?.({ item: { id: i.id } })}>{i.text}</button>)}</div>
  ),
}));
vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
  SwitchComponent: ({ checked, htmlAttributes }: { checked?: boolean; htmlAttributes?: Record<string, string> }) => <input type="checkbox" role="switch" defaultChecked={checked} {...htmlAttributes} />,
}));
vi.mock('@syncfusion/ej2-react-grids', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ColumnDirective: ({ headerText }: { headerText?: string }) => <div role="columnheader">{headerText}</div>,
  Inject: () => null,
  Page: () => null,
  Resize: () => null,
  RowDD: () => null,
  Sort: () => null,
  Toolbar: () => null,
}));
vi.mock('@syncfusion/ej2-react-layouts', () => ({
  SplitterComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  PanesDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  PaneDirective: ({ content }: { content?: () => React.ReactNode }) => <div>{content?.()}</div>,
}));
vi.mock('@syncfusion/ej2-react-navigations', () => ({
  TabComponent: ({ children }: { children?: React.ReactNode }) => <div role="tablist">{children}</div>,
  TabItemsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  TabItemDirective: ({ header, content }: { header?: { text?: string }; content?: () => React.ReactNode }) => <div role="tab" aria-label={header?.text}>{content?.()}</div>,
  TreeViewComponent: ({ fields }: { fields?: { dataSource?: Array<{ id: string; text: string }> } }) => <ul>{fields?.dataSource?.map((item) => <li key={item.id}>{item.text}</li>)}</ul>,
}));

vi.mock('../workspace/SchemaPackageEditor', () => ({
  SchemaPackageEditor: ({ packageId, onClose }: { packageId: string; onClose: () => void }) => <section role="region" aria-label="Schema editor" data-package={packageId}><button type="button" onClick={onClose}>← Schemas</button></section>,
}));

import { SchemaCatalogPage } from './SchemaCatalogPage';
import { SchemaPackageWorkspacePage } from './SchemaPackageWorkspacePage';

function renderWithUser(role: string, path = '/admin/schemas') {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'john@bold-idp.local', role, tenantId: 't', tenantName: 'T' } as never));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<SchemaManagementGuard />}>
            <Route path="/admin/schemas" element={<SchemaCatalogPage />} />
            <Route path="/admin/schemas/:packageId" element={<SchemaPackageWorkspacePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('Schema management routes', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('renders the schema catalog shell for authorized users', async () => {
    renderWithUser('TenantAdmin');
    expect(await screen.findByRole('heading', { name: 'Schema Catalog' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Import Package' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Create Schema' })).not.toBeInTheDocument();
  });

  it('opens the schema editor from a direct link for authorized users', async () => {
    renderWithUser('TenantAdmin', '/admin/schemas/invoice-processing');
    expect(await screen.findByRole('region', { name: 'Schema editor' })).toHaveAttribute('data-package', 'invoice-processing');
  });

  it('blocks unauthorized users from schema administration', () => {
    renderWithUser('DocumentProcessor');
    expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument();
    expect(screen.getByText('You do not have permission to view this screen.')).toBeInTheDocument();
  });
});
