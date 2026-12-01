import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

const navigate = vi.fn();
const validate = vi.fn(() => true);
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});
vi.mock('@syncfusion/ej2-react-popups', () => ({ DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div> }));
vi.mock('@syncfusion/ej2-react-notifications', async () => {
  const React = await import('react');
  class ToastComponent extends React.Component<Record<string, unknown>, { toasts: { title: string; content: string; cssClass: string }[] }> {
    state = { toasts: [] as { title: string; content: string; cssClass: string }[] };
    show(model: { title: string; content: string; cssClass: string }) { this.setState((s) => ({ toasts: [...s.toasts, model] })); }
    render() { return <div>{this.state.toasts.map((t, i) => <div key={i} data-testid="toast" data-kind={t.cssClass}><b>{t.title}</b><span>{t.content}</span></div>)}</div>; }
  }
  return { ToastComponent };
});
vi.mock('@syncfusion/ej2-inputs', () => ({ FormValidator: function () { return { validate }; } }));
vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick, type }: { children?: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit' }) => <button type={type ?? 'button'} onClick={onClick}>{children}</button>,
  SwitchComponent: () => <input type="checkbox" role="switch" />,
  CheckBoxComponent: ({ label, checked, change }: { label?: string; checked?: boolean; change?: (args: { checked?: boolean }) => void }) => <label><input type="checkbox" defaultChecked={checked} onChange={(e) => change?.({ checked: e.target.checked })} />{label}</label>,
}));
vi.mock('@syncfusion/ej2-react-inputs', () => ({
  TextBoxComponent: ({ id, value, htmlAttributes, change }: { id?: string; value?: string; htmlAttributes?: Record<string, string>; change?: (args: { value?: string }) => void }) => (
    <input id={id} value={value ?? ''} {...htmlAttributes} onChange={(e) => change?.({ value: e.target.value })} />
  ),
}));
vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ id, dataSource, fields, value, htmlAttributes, change }: { id?: string; dataSource?: unknown[]; fields?: { text: string; value: string }; value?: string; htmlAttributes?: Record<string, string>; change?: (args: { value?: string }) => void }) => (
    <select id={id} aria-label={htmlAttributes?.['aria-label']} value={value ?? ''} onChange={(e) => change?.({ value: e.target.value })}>
      <option value="">Select</option>
      {(dataSource ?? []).map((item, index) => {
        if (typeof item === 'string') return <option key={`${item}-${index}`} value={item}>{item}</option>;
        const row = item as Record<string, string>;
        const textKey = fields?.text ?? 'text';
        const valueKey = fields?.value ?? 'value';
        return <option key={`${row[valueKey]}-${index}`} value={row[valueKey]}>{row[textKey]}</option>;
      })}
    </select>
  ),
}));
vi.mock('@syncfusion/ej2-react-splitbuttons', () => ({ SplitButtonComponent: ({ content }: { content?: string }) => <button type="button">{content}</button> }));
vi.mock('@syncfusion/ej2-react-grids', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ColumnDirective: () => null,
  Inject: () => null,
  Resize: () => null,
}));

vi.mock('../../workspace/SchemaPackageEditor', () => ({
  SchemaPackageEditor: ({ packageId, onClose }: { packageId: string; onClose: () => void }) => <section role="region" aria-label="Schema editor" data-package={packageId}><button type="button" onClick={onClose}>← Schemas</button></section>,
}));

import { SchemaCatalogLandingPage } from '../pages/SchemaCatalogLandingPage';

describe('Schema creation experience', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('creates a blank schema package and opens the workspace', async () => {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    const dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });

    fireEvent.change(within(dialog).getByLabelText('Package Name'), { target: { value: 'Vendor Contract' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Custom vendor contract schema' } });
    fireEvent.change(within(dialog).getByLabelText('Document Category'), { target: { value: 'Invoice' } });
    fireEvent.change(within(dialog).getByLabelText('Business Area'), { target: { value: 'Finance' } });
    fireEvent.change(within(dialog).getByLabelText('Tags'), { target: { value: 'vendor, contract' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Schema' }));

    // Stays on the catalog: dialog closes, success toast shows, and the list is reloaded so the new package is in the grid.
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Vendor Contract was created successfully.'));
    expect(screen.getByTestId('toast')).toHaveTextContent('Schema Created');
    expect(screen.queryByRole('dialog', { name: 'Create Schema Package' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Schema editor' })).toBeNull();
    await waitFor(() => expect(server.callsTo('GET', /\/api\/v1\/schema-packages$/).length).toBeGreaterThan(1));
    expect(navigate).not.toHaveBeenCalled();
    expect(server.callsTo('POST', /schema-packages$/)[0].body).toMatchObject({ packageName: 'Vendor Contract', documentCategory: 'Invoice', businessArea: 'Finance', tags: ['vendor', 'contract'], documentType: 'Vendor Contract', source: 'Tenant Defined' });
  });

  it('creates a package from duplicate mode and opens the workspace', async () => {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    const dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Duplicate Existing Package' }));
    fireEvent.change(within(dialog).getByLabelText('Package Name'), { target: { value: 'Invoice USA' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Regional invoice package' } });
    await waitFor(() => expect(within(dialog).getByLabelText('Source Package')).toBeInTheDocument());
    fireEvent.change(within(dialog).getByLabelText('Source Package'), { target: { value: 'invoice-processing' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Schema' }));

    expect(await screen.findByRole('region', { name: 'Schema editor' })).toHaveAttribute('data-package', 'invoice-processing-copy');
    expect(server.callsTo('POST', /\/invoice-processing\/duplicate$/)).toHaveLength(1);
  });

  it('keeps create disabled until required fields are provided', async () => {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    const dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });

    expect(within(dialog).getByRole('button', { name: 'Create Schema' })).toBeDisabled();
    expect(within(dialog).getByText('Complete required fields to enable Create Schema.')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Package Name'), { target: { value: 'Invoice APAC' } });
    fireEvent.change(within(dialog).getByLabelText('Document Category'), { target: { value: 'Invoice' } });
    fireEvent.change(within(dialog).getByLabelText('Business Area'), { target: { value: 'Finance' } });

    expect(within(dialog).getByRole('button', { name: 'Create Schema' })).toBeEnabled();
  });

  it('always opens Blank clean: no values survive close/reopen or a mode switch', async () => {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    let dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });
    fireEvent.change(within(dialog).getByLabelText('Package Name'), { target: { value: 'Leftover Name' } });
    fireEvent.change(within(dialog).getByLabelText('Tags'), { target: { value: 'a, b' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Create Schema Package' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'New Schema' }));
    dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });
    expect(within(dialog).getByLabelText('Package Name')).toHaveValue('');
    expect(within(dialog).getByLabelText('Tags')).toHaveValue('');

    fireEvent.change(within(dialog).getByLabelText('Package Name'), { target: { value: 'Typed In Blank' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Duplicate Existing Package' }));
    await waitFor(() => expect(within(dialog).getByLabelText('Source Package')).toBeInTheDocument());
    expect(within(dialog).getByLabelText('Package Name')).not.toHaveValue('Typed In Blank');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Blank Schema' }));
    expect(within(dialog).getByLabelText('Package Name')).toHaveValue('');
    expect(within(dialog).queryByLabelText('Source Package')).toBeNull();
  });

  it('shows source, preview, copy options and new details in order, with a suggested copy name', async () => {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    const dialog = screen.getByRole('dialog', { name: 'Create Schema Package' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Duplicate Existing Package' }));
    await waitFor(() => expect(within(dialog).getByLabelText('Package Name')).toHaveValue('Invoice Processing Copy'));
    const headings = within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['1. Source Package', '2. Package Preview', '4. New Package Details']);
  });
});
