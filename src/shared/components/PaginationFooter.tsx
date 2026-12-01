import { useEffect } from 'react';

export const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = PAGE_SIZE_OPTIONS[0];

type PaginationFooterProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
  itemCount: number;
  noun: string;
  /** True while a page is being fetched; navigation is locked so rapid clicks cannot request stale pages. */
  isLoading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

const toCount = (value: number) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** Pure paging state so every enable/disable rule is testable. */
export function getPaginationState({ page, pageCount, totalCount, pageSize, itemCount, isLoading = false }: Pick<PaginationFooterProps, 'page' | 'pageCount' | 'totalCount' | 'pageSize' | 'itemCount' | 'isLoading'>) {
  const total = toCount(totalCount);
  const size = Math.max(1, toCount(pageSize));
  // Trust the larger of the reported page count and what total/pageSize implies, never less than 1.
  const lastPage = Math.max(1, toCount(pageCount), Math.ceil(total / size));
  const requested = Math.max(1, toCount(page));
  const current = Math.min(requested, lastPage);
  const items = total === 0 ? 0 : toCount(itemCount);
  const first = items === 0 ? 0 : (current - 1) * size + 1;
  const last = items === 0 ? 0 : Math.min(total, first + items - 1);
  return {
    current,
    lastPage,
    first,
    last,
    total,
    outOfRange: requested > lastPage,
    canPrevious: !isLoading && current > 1,
    canNext: !isLoading && current < lastPage,
  };
}

/** Shared grid footer: range text on the left; page size and Previous / Page x of y / Next grouped on the right. */
export function PaginationFooter({ page, pageCount, pageSize, totalCount, itemCount, noun, isLoading = false, onPageChange, onPageSizeChange }: PaginationFooterProps) {
  const state = getPaginationState({ page, pageCount, totalCount, pageSize, itemCount, isLoading });

  // A stale ?page= beyond the last page (filter narrowed, items deleted) is corrected once data has loaded.
  useEffect(() => {
    if (!isLoading && state.outOfRange) onPageChange(state.lastPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, state.outOfRange, state.lastPage]);

  return (
    <nav className="repo-pagination grid-footer" aria-label={`${noun} pagination`}>
      <span className="muted" aria-live="polite">Showing {state.first}-{state.last} of {state.total} {noun}</span>
      <div className="grid-footer__controls">
        <label className="grid-footer__size">
          <span>Page size</span>
          <select value={pageSize} disabled={isLoading} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
            {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <button type="button" className="secondary-button" disabled={!state.canPrevious} onClick={() => onPageChange(state.current - 1)}>Previous</button>
        <span className="muted" aria-current="page">Page {state.current} of {state.lastPage}</span>
        <button type="button" className="secondary-button" disabled={!state.canNext} onClick={() => onPageChange(state.current + 1)}>Next</button>
      </div>
    </nav>
  );
}
