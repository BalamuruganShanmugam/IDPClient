import { ToolbarComponent, TextBoxComponent } from '@/shared/components/SyncfusionWrappers';

type RepositoryToolbarProps = {
  searchText: string;
  onSearchTextChange: (value: string) => void;
  onRefresh: () => void;
  onClearFilters: () => void;
  onUpload: () => void;
};

export function RepositoryToolbar({ searchText, onSearchTextChange, onRefresh, onClearFilters, onUpload }: RepositoryToolbarProps) {
  return (
    <ToolbarComponent>
      <div className="toolbar">
        <div>
          <h1>Document Repository</h1>
          <p className="muted">Central record for every uploaded document and its lifecycle.</p>
        </div>
        <div className="toolbar__actions">
          <TextBoxComponent
            aria-label="Search documents"
            placeholder="Search documents"
            value={searchText}
            onChange={(event) => onSearchTextChange(event.target.value)}
          />
          <button type="button" className="toolbar__button secondary-button" onClick={onClearFilters}>Clear</button>
          <button type="button" className="toolbar__button secondary-button" onClick={onRefresh}>Refresh</button>
          <button type="button" className="toolbar__button primary-button" onClick={onUpload}>Upload document</button>
        </div>
      </div>
    </ToolbarComponent>
  );
}
