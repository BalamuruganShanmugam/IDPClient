import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { DateRangePickerComponent, type RangeEventArgs } from '@syncfusion/ej2-react-calendars';
import { HISTORY_CATEGORIES, HISTORY_CATEGORY_LABEL, type HistoryFilterState } from '../types/HistoryModels';

const fields = { value: 'v', text: 't' };

/** One row: Category, User, Event Type, Date Range, Search. All but Search are sent to the server. */
export function HistoryFilters({ value, users, eventTypes, onChange }: {
  value: HistoryFilterState;
  users: string[];
  eventTypes: string[];
  onChange: (next: HistoryFilterState) => void;
}) {
  return (
    <div className="history-panel__filters" role="search" aria-label="Filter history">
      <DropDownListComponent
        dataSource={[{ v: '', t: 'All categories' }, ...HISTORY_CATEGORIES.map((c) => ({ v: c, t: HISTORY_CATEGORY_LABEL[c] }))]}
        fields={fields}
        value={value.category}
        popupHeight="240px"
        htmlAttributes={{ 'aria-label': 'Filter Category' }}
        change={(e: { value: string | null }) => onChange({ ...value, category: (e.value ?? '') as HistoryFilterState['category'] })}
      />
      <DropDownListComponent
        dataSource={[{ v: '', t: 'All users' }, ...users.map((u) => ({ v: u, t: u }))]}
        fields={fields}
        value={value.performedBy}
        popupHeight="240px"
        htmlAttributes={{ 'aria-label': 'Filter User' }}
        change={(e: { value: string | null }) => onChange({ ...value, performedBy: e.value ?? '' })}
      />
      <DropDownListComponent
        dataSource={[{ v: '', t: 'All events' }, ...eventTypes.map((u) => ({ v: u, t: u }))]}
        fields={fields}
        value={value.eventType}
        popupHeight="240px"
        htmlAttributes={{ 'aria-label': 'Filter Event Type' }}
        change={(e: { value: string | null }) => onChange({ ...value, eventType: e.value ?? '' })}
      />
      <DateRangePickerComponent
        placeholder="Date range"
        showClearButton
        htmlAttributes={{ 'aria-label': 'Filter Date Range' }}
        change={(e: RangeEventArgs) => onChange({
          ...value,
          from: e.startDate ? e.startDate.toISOString() : '',
          to: e.endDate ? new Date(e.endDate.getTime() + 86_399_999).toISOString() : '',
        })}
      />
      <TextBoxComponent
        placeholder="Search..."
        value={value.search}
        showClearButton
        htmlAttributes={{ 'aria-label': 'Search History' }}
        input={(e: { value?: string }) => onChange({ ...value, search: e.value ?? '' })}
      />
    </div>
  );
}
