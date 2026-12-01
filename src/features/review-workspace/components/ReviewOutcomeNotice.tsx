// One-shot success notice shown on the Review Queue after an approve / reject. It travels in the router state
// (the workspace page that raised it is already gone) and is removed from history so a reload does not repeat it.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export type ReviewOutcomeNoticeState = { notice?: { tone: 'success'; message: string } };
const AUTO_DISMISS_MS = 6000;

export function ReviewOutcomeNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const incoming = (location.state as ReviewOutcomeNoticeState | null)?.notice;
  const [notice, setNotice] = useState(incoming ?? null);

  useEffect(() => {
    if (!incoming) return undefined;
    setNotice(incoming);
    // Drop it from the history entry so Back / reload does not show it again; keep the rest of the state.
    const { notice: _consumed, ...rest } = (location.state as Record<string, unknown>) ?? {};
    navigate(`${location.pathname}${location.search}`, { replace: true, state: Object.keys(rest).length ? rest : null });
    const timer = window.setTimeout(() => setNotice(null), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming?.message]);

  if (!notice) return null;
  return (
    <div className="review-notice review-notice--success" role="status" aria-live="polite">
      <span aria-hidden="true">✅</span>
      <span>{notice.message}</span>
      <button type="button" className="review-notice__close" aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button>
    </div>
  );
}
