import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/mappingDesignerApi', () => ({
  saveMappingDefinition: vi.fn(async () => ({
    definition: {
      packageId: 'pkg-invoice-001',
      destinationType: 'SAP',
      destinationName: 'SAP AP',
      destinationField: 'DocumentNumber',
      mappings: [
        { id: 'map-1', sourceField: 'Invoice Number', destinationField: 'DocumentNumber', transform: 'Direct', transformConfiguration: '' , warning: 'Destination field deprecated', displayOrder: 1 },
      ],
      customDestination: { name: 'Custom REST', destinationField: 'CustomField', description: 'External endpoint' },
      warnings: [{ message: 'Destination field deprecated' }],
    },
    serverErrors: [],
  })),
}));

vi.mock('@syncfusion/ej2-react-popups', () => ({ DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div> }));
vi.mock('@syncfusion/ej2-react-grids', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ColumnDirective: ({ headerText }: { headerText?: string }) => <div role="columnheader">{headerText}</div>,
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
vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ value, change, 'aria-label': ariaLabel, dataSource }: { value?: string; change?: (args: { value: string }) => void; 'aria-label'?: string; dataSource?: string[] }) => <select aria-label={ariaLabel} value={value ?? ''} onChange={(event) => change?.({ value: event.target.value })}>{(dataSource ?? []).map((item) => <option key={item} value={item}>{item}</option>)}</select>,
}));

import { MappingRegistryDesigner } from '../components/MappingRegistryDesigner';
import { mappingDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('MappingRegistryDesigner', () => {
  it('supports mapping editing, JSON view, and save replacement', () => {
    const onStateChange = vi.fn();
    render(<MappingRegistryDesigner state={mappingDesignerMock} onStateChange={onStateChange} />);

    expect(screen.getAllByRole('grid')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Add Mapping' })).toBeEnabled();
    expect(screen.getByLabelText('Package State')).toHaveTextContent('Enabled');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('status', { name: 'System Package Banner' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Mapping' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Mapping Dialog' });
    fireEvent.change(within(dialog).getByLabelText('Source Field'), { target: { value: 'Invoice Number' } });
    fireEvent.change(within(dialog).getByLabelText('Destination Field'), { target: { value: 'DocumentNumber' } });
    fireEvent.change(within(dialog).getByLabelText('Transform'), { target: { value: 'Direct' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onStateChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle JSON View' }));
    expect(screen.getByLabelText('Mapping JSON View')).toHaveTextContent('mappings');
  });

  it('shows warnings, errors, and archived restrictions', () => {
    const { rerender } = render(<MappingRegistryDesigner state={mappingDesignerMock} />);
    expect(screen.getByRole('status', { name: 'Mapping Warning Banner' })).toHaveTextContent('Destination field deprecated');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid Destination');
    rerender(<MappingRegistryDesigner state={{ ...mappingDesignerMock, archived: true, permissions: { canEdit: false, allowedActions: [] } }} />);
    expect(screen.getByRole('status', { name: 'Archived Package Banner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Mapping' })).toBeDisabled();
  });
});
