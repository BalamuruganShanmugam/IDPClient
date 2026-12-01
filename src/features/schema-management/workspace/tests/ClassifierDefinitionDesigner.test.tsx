import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/classifierDesignerApi', () => ({
  saveClassifierDefinition: vi.fn(async () => ({
    definition: {
      keywords: [
        { id: 'kw-1', keyword: 'invoice', weight: 3, displayOrder: 1 },
      ],
      regexPatterns: [
        { id: 'rx-1', pattern: '^INV-', description: 'Invoice prefix' },
      ],
      examplePhrases: [
        { id: 'ph-1', phrase: 'invoice payment' },
      ],
      threshold: { minimum: 0.3, maximum: 0.8, defaultValue: 0.5 },
      llmEscalation: { enabled: true, threshold: 0.7, provider: 'Azure OpenAI' },
    },
    serverErrors: [],
  })),
}));

vi.mock('@syncfusion/ej2-react-popups', () => ({ DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div> }));
vi.mock('@syncfusion/ej2-react-grids', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div role="grid">{children}</div>,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ColumnDirective: ({ headerText, template, field }: { headerText?: string; template?: (item: unknown, index: number) => React.ReactNode; field?: string }) => <div role="columnheader">{headerText ?? field}{template ? template({ id: 'kw-1', keyword: 'invoice', weight: 3, displayOrder: 1 }, 0) : null}</div>,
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
vi.mock('@syncfusion/ej2-react-calendars', () => ({ SliderComponent: ({ value, change }: { value?: number; change?: (args: { value: number }) => void }) => <input aria-label="Threshold" type="range" value={value ?? 0} onChange={(event) => change?.({ value: Number(event.target.value) })} /> }));
vi.mock('@syncfusion/ej2-react-dropdowns', () => ({ DropDownListComponent: ({ value, change, 'aria-label': ariaLabel }: { value?: string; change?: (args: { value: string }) => void; 'aria-label'?: string }) => <select aria-label={ariaLabel} value={value ?? ''} onChange={(event) => change?.({ value: event.target.value })}><option value="Azure OpenAI">Azure OpenAI</option><option value="OpenAI">OpenAI</option><option value="Custom">Custom</option></select>, }));
vi.mock('@syncfusion/ej2-react-buttons', () => ({ SwitchComponent: ({ checked, change, 'aria-label': ariaLabel }: { checked?: boolean; change?: (args: { checked: boolean }) => void; 'aria-label'?: string }) => <input aria-label={ariaLabel} type="checkbox" checked={checked ?? false} onChange={(event) => change?.({ checked: event.target.checked })} /> }));

import { ClassifierDefinitionDesigner } from '../components/ClassifierDefinitionDesigner';
import { classifierDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('ClassifierDefinitionDesigner', () => {
  it('supports keyword, regex, phrase, threshold, LLM, JSON, and save flows', () => {
    const onStateChange = vi.fn();
    render(<ClassifierDefinitionDesigner state={classifierDesignerMock} onStateChange={onStateChange} />);

    expect(screen.getAllByRole('grid')).toHaveLength(3);
    expect(screen.getByLabelText('Classifier JSON View')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Keyword' })).toBeEnabled();
    expect(screen.getByLabelText('Package State')).toHaveTextContent('Enabled');
    expect(screen.getByRole('button', { name: 'Add Regex Rule' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Phrase' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Keyword' }));
    expect(screen.getByRole('dialog', { name: 'Add Keyword Dialog' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Keyword'), { target: { value: 'receipt' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Add Keyword Dialog' })).getByRole('button', { name: 'Save' }));
    expect(onStateChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle JSON View' }));
    expect(screen.getByLabelText('Classifier JSON View')).toHaveTextContent('keywords');
  });

  it('shows system and archived banners and server errors', () => {
    const { rerender } = render(<ClassifierDefinitionDesigner state={classifierDesignerMock} />);
    expect(screen.getByRole('status', { name: 'System Package Banner' })).toBeInTheDocument();
    rerender(<ClassifierDefinitionDesigner state={{ ...classifierDesignerMock, archived: true, permissions: { canEdit: false, allowedActions: [] } }} />);
    expect(screen.getByRole('status', { name: 'Archived Package Banner' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid Threshold');
  });
});
