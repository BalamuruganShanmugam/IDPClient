import { useEffect, useState } from 'react';
import { getValidationResult } from '@/services/document.service';
import { mockValidationResult } from '@/services/mockData';
import { LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';

export function ValidationResultPage() {
  const [data, setData] = useState<typeof mockValidationResult | null>(null);

  useEffect(() => {
    getValidationResult().then((result) => setData(result));
  }, []);

  if (!data) {
    return <LoadingState title="Loading validation data" description="Fetching mock validation results." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="Validation Result" />
      <div className="workbench-split">
        <div className="panel card">
          <div className="badge">Validation results</div>
          <h1>Validation result</h1>
          <p>Status: <strong>{data.status}</strong></p>
          <p>Confidence: {data.confidence}%</p>
          <table className="table">
            <tbody>
              {data.checks.map((check) => (
                <tr key={check.name}>
                  <th>{check.name}</th>
                  <td>{check.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel card">
          <h2>Next action</h2>
          <p>{data.status === 'Passed' ? 'Validated content can proceed to review workbench.' : 'Validation requires correction before review.'}</p>
          <div className="review-actions">
            <button type="button" className="secondary-button">Request correction</button>
            <button type="button" className="primary-button">Send to review</button>
          </div>
        </div>
      </div>
    </div>
  );
}
