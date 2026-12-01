import { useEffect, useState } from 'react';
import { getOcrResult } from '@/services/document.service';
import { mockOcrResult } from '@/services/mockData';
import { LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';

export function OcrViewerPage() {
  const [ocr, setOcr] = useState<typeof mockOcrResult | null>(null);

  useEffect(() => {
    getOcrResult().then((result) => setOcr(result));
  }, []);

  if (!ocr) {
    return <LoadingState title="Loading OCR data" description="Fetching mock OCR output." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="OCR" />
      <div className="workbench-split">
      <div className="panel card">
        <div className="badge">OCR results</div>
        <h1>OCR viewer</h1>
        <p>Confidence: {ocr.confidence}%</p>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{ocr.rawText}</pre>
      </div>
      <div className="panel card">
        <h2>Document preview</h2>
        <div className="document-preview">
          EJ2 PDF Viewer placeholder
        </div>
      </div>
      </div>
    </div>
  );
}
