import type { RepositoryDocumentStatus, RepositoryStageFilter } from '../types';

type DocumentFiltersProps = {
  status: 'All' | RepositoryDocumentStatus;
  documentType: 'All' | string;
  /** Choices built from the loaded data (see buildDocumentTypeOptions). */
  documentTypeOptions: string[];
  workflowStage: RepositoryStageFilter;
  source: 'All' | string;
  onStatusChange: (value: 'All' | RepositoryDocumentStatus) => void;
  onDocumentTypeChange: (value: 'All' | string) => void;
  onWorkflowStageChange: (value: RepositoryStageFilter) => void;
  onSourceChange: (value: 'All' | string) => void;
};

const statusOptions: Array<'All' | RepositoryDocumentStatus> = ['All', 'Uploaded', 'Queued', 'Processing', 'Completed', 'Failed'];
const workflowStageOptions: RepositoryStageFilter[] = ['All', 'Upload', 'Document Registered', 'Processing Status', 'OCR', 'Extraction Result', 'Classification Result', 'Validation Result', 'Review Workbench', 'Workflow / Approval'];
const sourceOptions = ['All', 'Upload', 'Email', 'API', 'Scanner'];

export function DocumentFilters({ status, documentType, documentTypeOptions, workflowStage, source, onStatusChange, onDocumentTypeChange, onWorkflowStageChange, onSourceChange }: DocumentFiltersProps) {
  return (
    <section className="panel card repo-filters" aria-label="Document filters">
      <div className="repo-filters__row">
        <label>
          <span>Status</span>
          <select value={status} onChange={(event) => onStatusChange(event.target.value as 'All' | RepositoryDocumentStatus)}>
            {statusOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label>
          <span>Type</span>
          <select value={documentType} onChange={(event) => onDocumentTypeChange(event.target.value)}>
            {documentTypeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label>
          <span>Stage</span>
          <select value={workflowStage} onChange={(event) => onWorkflowStageChange(event.target.value as RepositoryStageFilter)}>
            {workflowStageOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label>
          <span>Source</span>
          <select value={source} onChange={(event) => onSourceChange(event.target.value)}>
            {sourceOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}
