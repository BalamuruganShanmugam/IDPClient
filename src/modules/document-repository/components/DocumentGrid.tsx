import { Badge, GridComponent } from '@/shared/components/SyncfusionWrappers';
import type { RepositoryActionHandlers, RepositoryDocument } from '../types';
import { StatusBadge } from './StatusBadge';
import { DocumentActions } from './DocumentActions';

type DocumentGridProps = RepositoryActionHandlers & {
  documents: RepositoryDocument[];
  selectedDocumentId?: string;
  onSelectDocument: (documentId: string) => void;
};

export function DocumentGrid({ documents, selectedDocumentId, onSelectDocument, onComplete, onRequestReview, ...handlers }: DocumentGridProps) {
  return (
    <GridComponent>
      <div className="panel card repo-grid">
        <table className="table repo-grid__table">
          <thead>
            <tr>
              <th>Document Name</th>
              <th>Document Type</th>
              <th>Lifecycle</th>
              <th>Upload Date</th>
              <th>Created By</th>
              <th>Confidence</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => {
              const isSelected = selectedDocumentId === document.documentId;
              return (
                <tr
                  key={document.documentId}
                  className={isSelected ? 'repo-grid__row repo-grid__row--selected' : 'repo-grid__row'}
                  onClick={() => {
                    onSelectDocument(document.documentId);
                    handlers.onOpenDocument(document.documentId);
                  }}
                >
                  <td>
                    <strong>{document.displayFileName}</strong>
                    <div className="muted">{document.documentId}</div>
                  </td>
                  <td>{document.documentType}</td>
                  <td>
                    <StatusBadge status={document.documentStatus} />
                    {document.autoApproved ? <Badge tone="success">Auto Approved</Badge> : null}
                    <div className="muted" style={{ marginTop: 4 }}>{document.currentStage} · {document.progress}%</div>
                  </td>
                  <td>{document.receivedAt}</td>
                  <td>{document.uploadedBy}</td>
                  <td>{document.confidence}%</td>
                  <td onClick={(event) => event.stopPropagation()}>
                    <DocumentActions document={document} {...handlers} onComplete={onComplete} onRequestReview={onRequestReview} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </GridComponent>
  );
}
