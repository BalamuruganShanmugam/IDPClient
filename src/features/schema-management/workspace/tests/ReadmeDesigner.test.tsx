import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/readmeDesignerApi', () => ({
  saveReadme: vi.fn(async () => ({ content: '# README\n\n## Business Description\nSaved content.', serverErrors: [] })),
}));
vi.mock('@syncfusion/ej2-react-popups', () => ({ DialogComponent: ({ children, 'aria-label': ariaLabel }: { children?: React.ReactNode; 'aria-label'?: string }) => <div role="dialog" aria-label={ariaLabel}>{children}</div> }));
vi.mock('@syncfusion/ej2-react-navigations', () => ({ TabComponent: ({ children }: { children?: React.ReactNode }) => <div role="tablist">{children}</div>, TabItemsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>, TabItemDirective: ({ header, content }: { header?: { text?: string }; content?: () => React.ReactNode }) => <section role="tab" aria-label={header?.text}>{content?.()}</section> }));

import { ReadmeDesigner } from '../components/ReadmeDesigner';
import { readmeDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('ReadmeDesigner', () => {
  it('renders preview, sanitizes unsafe content, and saves through server contract', async () => {
    const onStateChange = vi.fn();
    render(<ReadmeDesigner state={readmeDesignerMock} onStateChange={onStateChange} />);
    expect(screen.getByRole('status', { name: 'System Package Banner' })).toBeInTheDocument();
    expect(screen.getByLabelText('Package State')).toHaveTextContent('Enabled');
    expect(screen.getByRole('article', { name: 'Markdown Preview' })).toHaveTextContent('README');
    fireEvent.change(screen.getByRole('textbox', { name: 'Markdown Editor' }), { target: { value: '# README\n\n<script>alert(1)</script>\n## Business Description\nUpdated' } });
    expect(screen.getByRole('article', { name: 'Markdown Preview' })).not.toContainHTML('<script>');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onStateChange).toHaveBeenCalled());
  });

  it('shows archived restrictions and blocks editing', () => {
    render(<ReadmeDesigner state={{ ...readmeDesignerMock, archived: true, permissions: { canEdit: false, allowedActions: [] } }} />);
    expect(screen.getByRole('status', { name: 'Archived Package Banner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit README' })).toBeDisabled();
  });
});
