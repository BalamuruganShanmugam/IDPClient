import type { PropsWithChildren } from 'react';

export { ButtonComponent } from '@syncfusion/ej2-react-buttons';
export { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
export { GridComponent, ColumnsDirective, ColumnDirective, Inject, Page, Sort, Filter, Selection, Resize, Toolbar } from '@syncfusion/ej2-react-grids';
export { SkeletonComponent } from '@syncfusion/ej2-react-notifications';
export { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
export { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';
export { DropDownButtonComponent } from '@syncfusion/ej2-react-splitbuttons';

export function CardComponent({ children }: PropsWithChildren) {
  return <section className="e-card repository-card">{children}</section>;
}
