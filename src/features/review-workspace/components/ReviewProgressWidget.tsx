// Compact review progress bar: completion %, per-status chips and the approval hint, in one slim block.
import type { ApprovalGate, ReviewProgress } from '../fieldReview/fieldReview';

export function ReviewProgressWidget({ progress, gate }: { progress: ReviewProgress; gate: ApprovalGate }) {
  const chips: Array<{ key: string; label: string; value: number; tone: 'ok' | 'info' | 'warn' | 'bad' }> = [
    { key: 'auto', label: 'Auto Accepted', value: progress.autoAccepted, tone: 'ok' },
    { key: 'validated', label: 'Validated', value: progress.validated, tone: 'ok' },
    { key: 'corrected', label: 'Corrected', value: progress.corrected, tone: 'info' },
    { key: 'needs', label: 'Needs Review', value: progress.needsReview, tone: progress.needsReview > 0 ? 'bad' : 'warn' },
  ];
  return (
    <section className="review-progress" aria-label="Review progress">
      <div className="review-progress__head">
        <h2 className="review-progress__title">Review Progress</h2>
        <span className="review-progress__pct">{progress.completePct}% Complete</span>
      </div>
      <div
        className="review-progress__bar"
        role="progressbar"
        aria-label="Review completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.completePct}
      >
        <span className="review-progress__fill" style={{ width: `${progress.completePct}%` }} />
      </div>
      <dl className="review-progress__counts">
        <div className="review-progress__chip review-progress__chip--total"><dt>Total Fields</dt><dd>{progress.total}</dd></div>
        {chips.map((chip) => (
          <div key={chip.key} className={`review-progress__chip review-progress__chip--${chip.tone}`}><dt>{chip.label}</dt><dd>{chip.value}</dd></div>
        ))}
      </dl>
      <p className={`review-progress__gate review-progress__gate--${gate.canApprove ? 'ok' : 'blocked'}`} role="status">{gate.message}</p>
    </section>
  );
}
