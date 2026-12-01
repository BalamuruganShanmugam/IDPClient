import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@syncfusion/ej2-react-dropdowns', () => ({ DropDownListComponent: () => null }));
vi.mock('@syncfusion/ej2-react-buttons', () => ({ SwitchComponent: () => null }));
vi.mock('@syncfusion/ej2-react-grids', () => ({ GridComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>, ColumnDirective: () => null, Inject: () => null, Page: () => null, Resize: () => null, Sort: () => null, Toolbar: () => null }));

import { SchemaCatalogGrid } from '../components/SchemaCatalogGrid';

describe('SchemaCatalog states', () => {
  it('renders loading skeleton', () => {
    render(<SchemaCatalogGrid mode="loading" />);
    expect(screen.getByTestId('schema-skeleton')).toBeInTheDocument();
  });
});
