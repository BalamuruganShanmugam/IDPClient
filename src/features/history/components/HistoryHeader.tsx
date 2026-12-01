import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';

const EXPORT_ITEMS = [{ text: 'Export CSV', id: 'csv' }, { text: 'Export JSON', id: 'json' }];

export function HistoryHeader({ total, lastUpdated, onExport, onClose }: {
  total: number;
  lastUpdated: string;
  onExport: (format: 'csv' | 'json') => void;
  onClose: () => void;
}) {
  return (
    <header className="history-panel__header">
      <div>
        <h2 id="history-panel-title">History</h2>
        <p className="muted history-panel__count">{total} {total === 1 ? 'Event' : 'Events'} · Last updated {lastUpdated}</p>
      </div>
      <div className="history-panel__actions">
        <DropDownButtonComponent
          items={EXPORT_ITEMS}
          cssClass="e-outline"
          disabled={total === 0}
          content="Export"
          select={(args: MenuEventArgs) => onExport(args.item.id as 'csv' | 'json')}
          aria-label="Export History"
        />
        <ButtonComponent cssClass="e-flat e-round" iconCss="e-icons e-close" aria-label="Close History" onClick={onClose} />
      </div>
    </header>
  );
}
