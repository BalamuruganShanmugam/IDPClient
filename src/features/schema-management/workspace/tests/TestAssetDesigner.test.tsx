import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/testAssetDesignerApi', () => ({
  saveTestAssets: vi.fn(async () => ({
    definition: {
      assets: [{ id: 'asset-1', sampleFileName: 'Invoice-001.pdf', expectedClassification: 'Invoice', expectedSchema: 'schema.json', expectedFields: [{ id: 'field-1', name: 'InvoiceNumber', displayOrder: 1 }], expectedJson: '{"invoice":true}', isPlaceholder: true, displayOrder: 1 }],
    },
    serverErrors: [],
  })),
}));
vi.mock('@syncfusion/ej2-react-popups', () => ({ DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div> }));
vi.mock('@syncfusion/ej2-react-grids', () => ({ GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>, ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>, ColumnDirective: ({ headerText }: { headerText?: string }) => <div role="columnheader">{headerText}</div>, Inject: ({ children }: { children?: React.ReactNode }) => <>{children}</>, Page: () => null, Resize: () => null, RowDD: () => null, Toolbar: () => null }));
vi.mock('@syncfusion/ej2-react-navigations', () => ({ TabComponent: ({ children }: { children?: React.ReactNode }) => <div role="tablist">{children}</div>, TabItemsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>, TabItemDirective: ({ header, content }: { header?: { text?: string }; content?: () => React.ReactNode }) => <section role="tab" aria-label={header?.text}>{content?.()}</section> }));

import { TestAssetDesigner } from '../components/TestAssetDesigner';
import { testAssetDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('TestAssetDesigner', () => {
  it('supports asset editing, JSON view, placeholder badges, and save replacement', () => {
    const onStateChange = vi.fn();
    render(<TestAssetDesigner state={testAssetDesignerMock} onStateChange={onStateChange} />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'System Package Banner' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Placeholder Badge' })).toBeInTheDocument();
    expect(screen.getByLabelText('Package State')).toHaveTextContent('Enabled');
    fireEvent.click(screen.getByRole('button', { name: 'Add Asset' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Test Asset Dialog' });
    fireEvent.change(within(dialog).getByLabelText('Sample File Name'), { target: { value: 'Receipt-Sample.pdf' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onStateChange).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle JSON View' }));
    expect(screen.getByLabelText('Test Asset JSON View')).toHaveTextContent('assets');
  });

  it('shows archived restrictions and validation errors', () => {
    const { rerender } = render(<TestAssetDesigner state={testAssetDesignerMock} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid Test Asset');
    rerender(<TestAssetDesigner state={{ ...testAssetDesignerMock, archived: true, permissions: { canEdit: false, allowedActions: [] } }} />);
    expect(screen.getByRole('status', { name: 'Archived Package Banner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Asset' })).toBeDisabled();
  });
});
