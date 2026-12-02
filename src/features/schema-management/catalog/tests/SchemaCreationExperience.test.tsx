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
  TextBoxComponent: ({ id, value, htmlAttributes, input }: { id?: string; value?: string; htmlAttributes?: Record<string, string>; input?: (args: { value?: string }) => void }) => (
    <input id={id} value={value ?? ''} {...htmlAttributes} onChange={(e) => input?.({ value: e.target.value })} />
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

describe('Schema creation experience (Schema.md: Create a New Schema)', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); navigate.mockClear(); });
  afterEach(() => server.restore());

  async function openCreate() {
    render(<MemoryRouter><SchemaCatalogLandingPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New Schema' }));
    return screen.getByRole('dialog', { name: 'Create New Schema' });
  }

  it('shows the four business fields with helper text, the Inactive message, and no Tags or file names', async () => {
    const dialog = await openCreate();
    for (const label of ['Schema Name', 'Description', 'Document Category', 'Business Area']) expect(within(dialog).getByLabelText(label)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Tags')).toBeNull();
    expect(within(dialog).getByText(/A new schema will be created with Inactive status\./)).toBeInTheDocument();
    expect(within(dialog).getByText('A unique name that identifies this schema (maximum 100 characters).')).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/schema\.json|classifier\.json|mapping\.json|validation\.json|manifest\.json/);
  });

  it('keeps Create Schema disabled until Schema Name and Document Category are given', async () => {
    const dialog = await openCreate();
    const create = within(dialog).getByRole('button', { name: 'Create Schema' });
    expect(create).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Schema Name'), { target: { value: 'Vendor Contract' } });
    expect(create).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Document Category'), { target: { value: 'Contract' } });
    expect(create).toBeEnabled();
  });

  it('rejects a name that is already used', async () => {
    const dialog = await openCreate();
    await waitFor(() => expect(server.callsTo('GET', /\/api\/v1\/schema-packages$/).length).toBeGreaterThan(1));
    fireEvent.change(within(dialog).getByLabelText('Schema Name'), { target: { value: 'invoice processing' } });
    fireEvent.change(within(dialog).getByLabelText('Document Category'), { target: { value: 'Invoice' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Schema' }));
    expect(await within(dialog).findByText('Schema Name must be unique.')).toBeInTheDocument();
    expect(server.callsTo('POST', /schema-packages$/)).toHaveLength(0);
  });

  it('creates the schema and opens it in the designer, not the list', async () => {
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText('Schema Name'), { target: { value: 'Vendor Contract' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Custom vendor contract schema' } });
    fireEvent.change(within(dialog).getByLabelText('Document Category'), { target: { value: 'Contract' } });
    fireEvent.change(within(dialog).getByLabelText('Business Area'), { target: { value: 'Legal' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Schema' }));

    expect(await screen.findByRole('region', { name: 'Schema editor' })).toHaveAttribute('data-package', 'vendor-contract');
    expect(screen.queryByRole('dialog', { name: 'Create New Schema' })).toBeNull();
    expect(server.callsTo('POST', /schema-packages$/)[0].body).toMatchObject({ packageName: 'Vendor Contract', description: 'Custom vendor contract schema', documentCategory: 'Contract', businessArea: 'Legal', tags: [] });
  });

  it('Cancel closes without creating, and reopening starts empty', async () => {
    let dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText('Schema Name'), { target: { value: 'Leftover Name' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Create New Schema' })).toBeNull();
    expect(server.callsTo('POST', /schema-packages$/)).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'New Schema' }));
    dialog = screen.getByRole('dialog', { name: 'Create New Schema' });
    expect(within(dialog).getByLabelText('Schema Name')).toHaveValue('');
  });
});
