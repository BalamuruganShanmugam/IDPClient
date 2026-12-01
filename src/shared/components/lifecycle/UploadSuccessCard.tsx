import { ChipListComponent, ChipsDirective, ChipDirective } from '@syncfusion/ej2-react-buttons';
import { formatHistoryDate } from '@/features/history';
import type { LifecycleState } from '@/models/LifecycleState';

const messages: Record<LifecycleState, { label: string; detail: string }> = {
  Queued: { label: 'Queued', detail: 'Waiting for processing service' },
  Processing: { label: 'Processing', detail: 'Extraction in progress' },
  ReviewRequired: { label: 'Review Required', detail: 'Review workflow created' },
  InReview: { label: 'In Review', detail: 'A reviewer is working on this document' },
  Rejected: { label: 'Rejected', detail: 'The review was rejected' },
  Approved: { label: 'Completed', detail: 'Document processing finished' },
  Completed: { label: 'Completed', detail: 'Document processing finished' },
  Failed: { label: 'Failed', detail: 'Processing failed' },
};

export function UploadSuccessCard({ documentId, name, state, submittedAt, onViewDocument, onGoToRepository, onUploadAnother }: {
  documentId: string;
  name: string;
  state: LifecycleState;
  submittedAt: string;
  onViewDocument: () => void;
  onGoToRepository: () => void;
  onUploadAnother: () => void;
}) {
  const message = messages[state];
  return (
    <section className="e-card upload-card upload-card--fade upload-success" role="status" aria-label="Upload summary">
      <div className="e-card-content">
        <h2>✅ Document Uploaded Successfully</h2>
        <p className="upload-filename">{name}</p>
        <dl className="upload-success__facts">
          <div><dt>Document Name</dt><dd>{name}</dd></div>
          <div><dt>Document ID</dt><dd>{documentId}</dd></div>
          <div><dt>Uploaded</dt><dd>{formatHistoryDate(submittedAt)}</dd></div>
          <div><dt>Status</dt><dd><ChipListComponent aria-label={`Status: ${message.label}`}><ChipsDirective><ChipDirective text={message.label} cssClass="e-info" /></ChipsDirective></ChipListComponent></dd></div>
        </dl>
        <p className="muted">{message.detail}. Your document was uploaded successfully. Processing continues in the background; you may continue working while extraction, classification and review workflows execute.</p>
        <footer className="upload-footer">
          <button type="button" className="btn pri" onClick={onViewDocument}>View Document</button>
          <button type="button" className="btn" onClick={onGoToRepository}>Go To Repository</button>
          <button type="button" className="btn" onClick={onUploadAnother}>Upload Another Document</button>
        </footer>
      </div>
    </section>
  );
}
