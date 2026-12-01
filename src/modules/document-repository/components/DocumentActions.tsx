import type { RepositoryDocument } from '../types';
import { RepositoryApi } from '@/services/document.service';
import { useQueryClient } from '@tanstack/react-query';

type DocumentActionsProps = {
  document: RepositoryDocument;
  onOpenStatus: (documentId: string) => void;
  onOpenClassification: (documentId: string) => void;
  onOpenExtraction: (documentId: string) => void;
  onOpenReview: (documentId: string) => void;
  onDownload: (documentId: string) => void;
  onDelete: (documentId: string) => void;
  onComplete: (documentId: string) => void;
  onRequestReview: (documentId: string) => void;
};

import { isActiveLifecycleState, toLifecycleState } from '@/models/LifecycleState';

export function DocumentActions({ document, onOpenStatus, onOpenClassification, onOpenExtraction, onOpenReview, onDownload, onDelete, onComplete, onRequestReview }: DocumentActionsProps) {
  const queryClient = useQueryClient();
  const reviewBlocked = isActiveLifecycleState(toLifecycleState(document.documentStatus, document.currentStage));
  const canComplete = document.allowedActions?.includes('complete');
  const canRequestReview = document.allowedActions?.includes('request-review');

  const handleComplete = async () => {
    try {
      await RepositoryApi.completeDocument(document.documentId);
      onComplete(document.documentId);
      // Refresh all relevant queries after completing document
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['repository'] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
    } catch (error) {
      console.error('Failed to complete document:', error);
    }
  };

  const handleRequestReview = async () => {
    try {
      await RepositoryApi.requestReview(document.documentId);
      onRequestReview(document.documentId);
      // Refresh all relevant queries after requesting review
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['repository'] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
    } catch (error) {
      console.error('Failed to request review:', error);
    }
  };

  return (
    <div className="repo-actions">
      <button type="button" className="secondary-button" onClick={() => onOpenStatus(document.documentId)}>Status</button>
      <button type="button" className="secondary-button" onClick={() => onOpenClassification(document.documentId)}>Classification</button>
      <button type="button" className="secondary-button" onClick={() => onOpenExtraction(document.documentId)}>Extraction</button>
      
      {canRequestReview && (
        <button
          type="button"
          className="secondary-button"
          onClick={handleRequestReview}
        >
          Request Review
        </button>
      )}
      
      <button
        type="button"
        className="secondary-button"
        disabled={reviewBlocked}
        title={reviewBlocked ? 'Document is still processing.' : undefined}
        onClick={() => onOpenReview(document.documentId)}
      >
        Review
      </button>
      {reviewBlocked ? <span className="muted" role="status">Document is still processing.</span> : null}
      
      {canComplete && (
        <button
          type="button"
          className="secondary-button"
          onClick={handleComplete}
        >
          Complete
        </button>
      )}
      
      <button type="button" className="secondary-button" onClick={() => onDownload(document.documentId)}>Download</button>
      <button type="button" className="secondary-button" onClick={() => onDelete(document.documentId)}>Delete</button>
    </div>
  );
}
