import type { PropsWithChildren } from 'react';

export { GridComponent, ColumnsDirective, ColumnDirective, Inject, Page, Sort, Filter, Search, ExcelExport } from '@syncfusion/ej2-react-grids';
export { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';

export function CardComponent({ children }: PropsWithChildren) {
  return <section className="e-card extraction-card">{children}</section>;
}

export function Badge({ children, tone = 'neutral' }: PropsWithChildren<{ tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'brand' }>) {
  return <span className={`badge${tone === 'neutral' ? '' : ` ${tone}`}`}>{children}</span>;
}
