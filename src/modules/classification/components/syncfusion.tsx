import type { PropsWithChildren } from 'react';

export { ButtonComponent } from '@syncfusion/ej2-react-buttons';
export { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
export { GridComponent, ColumnsDirective, ColumnDirective, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
export { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';

export function CardComponent({ children }: PropsWithChildren) {
	return <section className="e-card classification-card">{children}</section>;
}
