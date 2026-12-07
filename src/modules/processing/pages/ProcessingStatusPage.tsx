import { useEffect, useState } from 'react';
import { getDashboardDocuments, getProcessingStages, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import type { MockDocument } from '@/services/mockData';
import { subscribeToLiveDocumentRefresh } from '@/services/liveDocumentActivity';
import { LoadingState } from '@/shared/components/StateViews';

export function ProcessingStatusPage() {
  const [stages, setStages] = useState<string[] | null>(null);
  const [documents, setDocuments] = useState<MockDocument[] | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadData = () => {
      Promise.all([getProcessingStages(), getDashboardDocuments()]).then(([stageResult, documentResult]) => {
        if (isActive) {
          setStages(stageResult);
          setDocuments(documentResult);
        }
      });
    };

    loadData();
    const unsubscribe = subscribeToDocumentRepositoryChanges(loadData);
    const unsubscribeLive = subscribeToLiveDocumentRefresh(loadData);

    return () => {
      isActive = false;
      unsubscribe();
      unsubscribeLive();
    };
  }, []);

  if (!stages || !documents) {
    return <LoadingState title="Loading processing status" description="Fetching mock lifecycle data." />;
  }

  const queuedCount = documents.filter((document) => document.status === 'Queued').length;
  const processingCount = documents.filter((document) => document.status === 'Processing').length;
  const completedCount = documents.filter((document) => document.status === 'Completed').length;
  const reviewCount = documents.filter((document) => document.status !== 'Completed').length;

  return (
    <div className="panel card">
      <div className="badge">Processing lifecycle</div>
      <h1>Review queue</h1>
      <p className="muted">Live health of every document stage in the prototype reference.</p>
      <div className="queue-monitor">
        {documents.map((document) => (
          <div key={document.documentId} className="queue-monitor__row">
            <strong>{document.fileName}</strong>
            <span>{document.status}</span>
            <span>{document.confidence}%</span>
          </div>
        ))}
      </div>
      <div className="grid k4" style={{ margin: '12px 0 16px' }}>
        <div className="card kpi"><div className="l">Queued</div><div className="v" style={{ fontSize: 22 }}>{queuedCount}</div></div>
        <div className="card kpi"><div className="l">Processing</div><div className="v" style={{ fontSize: 22 }}>{processingCount}</div></div>
        <div className="card kpi"><div className="l">Completed</div><div className="v" style={{ fontSize: 22 }}>{completedCount}</div></div>
        <div className="card kpi"><div className="l">Review pending</div><div className="v" style={{ fontSize: 22 }}>{reviewCount}</div></div>
      </div>
      <div className="stage-list">
        {stages.map((stage, index) => (
          <div key={stage} className={`stage-item ${index === stages.length - 1 ? 'active' : ''}`}>
            {stage}
          </div>
        ))}
      </div>
    </div>
  );
}
