import type { PropsWithChildren } from 'react';

export { GridComponent, ColumnsDirective, ColumnDirective, Inject, Page, Sort, Filter, Search, Resize, Toolbar, Selection } from '@syncfusion/ej2-react-grids';
export { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';
export { SkeletonComponent } from '@syncfusion/ej2-react-notifications';
export { ButtonComponent } from '@syncfusion/ej2-react-buttons';


export function CardComponent({ children }: PropsWithChildren) {
  return <section className="e-card review-workspace-card">{children}</section>;
}
