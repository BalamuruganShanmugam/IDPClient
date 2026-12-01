import { useEffect, useState } from 'react';
import { getWorkflowApprovalState } from '@/services/document.service';
import { mockWorkflowApproval } from '@/services/mockData';
import { LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';

export function WorkflowApprovalPage() {
  const [data, setData] = useState<typeof mockWorkflowApproval | null>(null);

  useEffect(() => {
    getWorkflowApprovalState().then((result) => setData(result));
  }, []);

  if (!data) {
    return <LoadingState title="Loading approval data" description="Fetching workflow approval details." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="Workflow / Approval" />
      <div className="panel card">
        <div className="badge">Workflow approval</div>
        <h1>Approval</h1>
        <p>Status: <strong>{data.status}</strong></p>
        <p>Next action: {data.nextAction}</p>
        <p>Approver: {data.approver}</p>
        <div className="review-actions">
          <button type="button" className="secondary-button">Reject</button>
          <button type="button" className="primary-button">Approve and complete</button>
        </div>
      </div>
    </div>
  );
}
