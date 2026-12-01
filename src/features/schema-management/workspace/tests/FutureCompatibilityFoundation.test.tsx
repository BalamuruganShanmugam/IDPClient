import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@syncfusion/ej2-react-layouts', () => ({
  SplitterComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  PanesDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  PaneDirective: ({ content }: { content?: () => React.ReactNode }) => <div>{content?.()}</div>,
}));
vi.mock('@syncfusion/ej2-react-navigations', () => ({
  TabComponent: ({ children }: { children?: React.ReactNode }) => <div role="tablist">{children}</div>,
  TabItemsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  TabItemDirective: ({ header, content }: { header?: { text?: string }; content?: () => React.ReactNode }) => <section role="tab" aria-label={header?.text}>{content?.()}</section>,
  TreeViewComponent: ({ fields }: { fields?: { dataSource?: Array<{ id: string; text: string }> } }) => <ul>{fields?.dataSource?.map((item) => <li key={item.id}>{item.text}</li>)}</ul>,
}));

import { SchemaPackageWorkspacePage } from '../SchemaPackageWorkspacePage';

describe('Future compatibility foundation', () => {
  it('reserves a version history tab and announces the future capability notice', () => {
    render(
      <MemoryRouter initialEntries={['/admin/schemas/pkg-invoice-001']}>
        <Routes>
          <Route path="/admin/schemas/:packageId" element={<SchemaPackageWorkspacePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('tab', { name: 'Version History' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Version History' })).toBeInTheDocument();
    expect(screen.getByText('Version History is not yet available.')).toBeInTheDocument();
    expect(screen.getByLabelText('Manifest Navigation Tree')).toBeInTheDocument();
  });
});
