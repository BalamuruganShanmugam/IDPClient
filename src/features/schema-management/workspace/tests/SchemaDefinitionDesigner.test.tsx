import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/schemaDesignerApi', () => ({
  saveSchemaDefinition: vi.fn(async () => ({
    definition: {
      fields: [
        {
          id: 'field-1',
          name: 'Invoice Number',
          dataType: 'string',
          required: true,
          pattern: '',
          allowedValues: [],
          displayOrder: 1,
        },
        {
          id: 'field-2',
          name: 'Invoice Amount',
          dataType: 'currency',
          required: true,
          pattern: '',
          allowedValues: [],
          displayOrder: 2,
        },
        {
          id: 'field-3',
          name: 'Approved',
          dataType: 'boolean',
          required: false,
          pattern: '',
          allowedValues: [],
          displayOrder: 3,
        },
      ],
    },
    serverErrors: [],
  })),
}));
vi.mock('@syncfusion/ej2-react-popups', () => ({
  DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div>,
}));
vi.mock('@syncfusion/ej2-react-grids', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ColumnDirective: ({ headerText, template, field }: { headerText?: string; template?: (item: unknown, index: number) => React.ReactNode; field?: string }) => <div role="columnheader">{headerText ?? field}{template ? template({ id: 'field-1', name: 'Invoice Number', dataType: 'string', required: true, pattern: '', allowedValues: [], displayOrder: 1 }, 0) : null}</div>,
  Inject: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Page: () => null,
  Resize: () => null,
  RowDD: () => null,
  Toolbar: () => null,
}));
vi.mock('@syncfusion/ej2-react-navigations', () => ({
  TabComponent: ({ children }: { children?: React.ReactNode }) => <div role="tablist">{children}</div>,
  TabItemsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  TabItemDirective: ({ header, content }: { header?: { text?: string }; content?: () => React.ReactNode }) => <section role="tab" aria-label={header?.text}>{content?.()}</section>,
}));

import { SchemaDefinitionDesigner } from '../components/SchemaDefinitionDesigner';
import { schemaDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('SchemaDefinitionDesigner', () => {
  it('renders designer and JSON views and supports add/edit/delete/reorder/save', async () => {
    const onStateChange = vi.fn();
    render(<SchemaDefinitionDesigner state={schemaDesignerMock} onStateChange={onStateChange} />);

    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getByLabelText('Schema JSON View')).toHaveTextContent('fields');
    expect(screen.getByRole('button', { name: 'Add Field' })).toBeEnabled();
    expect(screen.getByLabelText('Package State')).toHaveTextContent('Enabled');
    expect(screen.getByRole('button', { name: 'Edit Invoice Number' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Invoice Number' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    expect(screen.getByRole('dialog', { name: 'Add Field Dialog' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'Tax' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Add Field Dialog' })).getByRole('button', { name: 'Save' }));
    expect(onStateChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Invoice Number' }));
    expect(screen.getByRole('dialog', { name: 'Edit Field Dialog' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'Invoice ID' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Edit Field Dialog' })).getByRole('button', { name: 'Save' }));

    fireEvent.click(screen.getByRole('button', { name: 'Delete Invoice Number' }));
    expect(screen.getByRole('dialog', { name: 'Delete Field Dialog' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    fireEvent.click(screen.getByRole('button', { name: 'Move Invoice Number down' }));
    expect(screen.getByRole('button', { name: 'Toggle JSON View' })).toBeInTheDocument();
  });

  it('shows system and archived package banners appropriately', () => {
    const { rerender } = render(<SchemaDefinitionDesigner state={schemaDesignerMock} />);
    expect(screen.getByRole('status', { name: 'System Package Banner' })).toBeInTheDocument();
    rerender(<SchemaDefinitionDesigner state={{ ...schemaDesignerMock, archived: true, permissions: { canEdit: false, allowedActions: [] } }} />);
    expect(screen.getByRole('status', { name: 'Archived Package Banner' })).toBeInTheDocument();
  });

  it('renders server errors on the affected row and in the validation area', () => {
    render(<SchemaDefinitionDesigner state={schemaDesignerMock} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Display Order conflict');
    expect(screen.getByText('Schema limit exceeded')).toBeInTheDocument();
  });
});
