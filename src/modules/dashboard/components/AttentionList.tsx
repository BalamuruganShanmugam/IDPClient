import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { documentConfidence, formatConfidence } from '@/shared/metadata';
import { resolveReviewIdForDocument } from '@/features/review-workspace/api/resolveReviewForDocument';
import { formatTime } from '@/modules/monitoring/format';
import type { MockDocument } from '@/services/mockData';

export const ATTENTION_LIMIT = 10;

type HomeDocument = MockDocument & {
  documentStatus?: string;
  status?: string;
  sourceSystem?: string;
  uploadedAtUtc?: string;
  createdAt?: string;
  failureReason?: string | null;
};

const statusOf = (d: HomeDocument) => String(d.documentStatus ?? d.status ?? '').replace(/\s/g, '').toLowerCase();
const receivedOf = (d: HomeDocument) => d.uploadedAtUtc ?? d.receivedAt ?? d.createdAt ?? '';
const newestFirst = (a: HomeDocument, b: HomeDocument) => receivedOf(b).localeCompare(receivedOf(a));

/** The most recent review and failed documents (R4.1, R4.3), at most 10 each. */
export function attentionItems(documents: HomeDocument[]) {
  return {
    review: documents.filter((d) => ['reviewrequired', 'needsreview'].includes(statusOf(d))).sort(newestFirst).slice(0, ATTENTION_LIMIT),
    failed: documents.filter((d) => statusOf(d) === 'failed').sort(newestFirst).slice(0, ATTENTION_LIMIT),
  };
}

function ReviewButton({ document }: { document: HomeDocument }) {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const name = document.displayFileName ?? document.fileName;
  const open = async () => {
    setOpening(true);
    setNotice(null);
    try {
      const reviewId = await resolveReviewIdForDocument(document.documentId, name);
      if (reviewId) navigate(`/reviews/${reviewId}/workspace`);
      else setNotice('No review found yet.');
    } catch {
      setNotice('Could not open the review.');
    } finally {
      setOpening(false);
    }
  };
  return (
    <>
      <button type="button" className="btn sm pri" onClick={open} disabled={opening} aria-label={`Review ${name}`}>Review</button>
      {notice ? <small className="dn" role="alert">{notice}</small> : null}
    </>
  );
}

/** "Needs your attention" (R4): review items with Review buttons for reviewers, failed items with View, or "All clear." */
export function AttentionList({ documents, canReview }: { documents: HomeDocument[]; canReview: boolean }) {
  const { review, failed } = attentionItems(documents);

  return (
    <div className="card">
      <h2>Needs your attention</h2>
      {review.length === 0 && failed.length === 0 ? <p className="muted" role="status">All clear.</p> : (
        <div className="list">
          {review.map((document) => {
            const confidence = documentConfidence(document);
            return (
              <div key={document.documentId} className="li">
                <div className="t">
                  <b>{document.displayFileName ?? document.fileName}</b>
                  <small>
                    {[document.documentType || 'Type not set', document.sourceSystem ?? document.source, receivedOf(document) ? formatTime(receivedOf(document)) : null].filter(Boolean).join(' · ')}
                  </small>
                </div>
                <span className="pill p-warn">{confidence === null ? 'Confidence not available' : `${formatConfidence(confidence)} confident`}</span>
                {canReview ? <ReviewButton document={document} /> : null}
              </div>
            );
          })}
          {failed.map((document) => (
            <div key={document.documentId} className="li">
              <div className="t">
                <b>{document.displayFileName ?? document.fileName}</b>
                <small>{document.failureReason || 'Processing failed'}</small>
              </div>
              <span className="pill p-bad">Failed</span>
              <Link to={`/documents/${document.documentId}/viewer`} className="btn sm" aria-label={`View ${document.displayFileName ?? document.fileName}`}>View</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
