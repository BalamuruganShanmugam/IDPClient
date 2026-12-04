// S-004R-HARDENING-03 (WP-CS004R-H03): enterprise reviewer work queue.
// Grid-first, one-click-to-review workbench aligned with ABBYY Vantage / Rossum /
// UiPath DU / Syntex / Hyperscience patterns.
//  - No Back To Repository (duplicate of left nav), no manual Refresh (auto refresh 30-60 s
//    with "Last Updated: HH:mm:ss"), no Open Repository in empty state (no buttons),
//    no status/confidence/assignee/date top-level filters (chips ARE the filter).
//  - Status filter row = Syncfusion ChipList (counts from Review Statistics API);
//    (search removed: the status KPI cards are the only filters).
//  - Slim grid: Document, Document Type, Confidence, Status, Updated, Actions(Review + dropdown).
//    Reason/Issues/Lock/Assignee move to the detail template (row expansion).
//  - Confidence: 90-100 green, 70-89 amber, <70 red. Status chips: warning/info/success/danger.

import { ConfidenceText, MISSING_TEXT, MetadataText, formatLifecycleStatus } from '@/shared/metadata';
import { DocumentNameCell } from '@/shared/components/DocumentNameCell';
import { useStableGridKey } from '../hooks/useStableGridKey';
import { useHoldHeight } from '../hooks/useHoldHeight';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, PaginationFooter } from '@/shared/components/PaginationFooter';
import { useCallback, useMemo, useRef, useState } from 'react';
import { SplitButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DocumentHistoryPanel } from '@/features/history';
import { assignReview, getReviewWorkspace, reassignReview } from '../api/reviewApi';
import { ReviewApiError, newCorrelationId } from '../api/reviewHttpClient';
import { AssignReviewDialog } from '../components/ReviewOutcomeDialogs';
import { ReviewOutcomeNotice } from '../components/ReviewOutcomeNotice';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppSelector } from '@/store/hooks';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  GridComponent,
  ColumnsDirective,
  ColumnDirective,
  Inject,
  Sort,
  CardComponent,
  SkeletonComponent,
  ButtonComponent,
} from '../components/syncfusion';
import { QUEUE_EMPTY_MESSAGES, QUEUE_EMPTY_SEARCH_MESSAGE } from '../queue/queueExperience';
import { getReviewQueue, type ReviewQueueQuery } from '../api/reviewApi';
import { usePermissions } from '../permissions/usePermissions';
import { toPermissionMessage } from '../permissions/permissionErrors';
import { toQueueItemViewModel, type ReviewQueueItemViewModel } from '../mappers/reviewMappers';
import { repositoryConfidenceFor, useDocumentConfidenceIndex } from '../queries/documentConfidenceIndex';
import { useReviewStatsQuery } from '../queries/reviewStats.queries';
import type { ReviewStatus } from '../types/review';
import { ExportStatusBadge } from '../fieldReview/ExportStatusBadge';
import { ReprocessingNotice } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { EXPORTS_ENABLED } from '../fieldReview/exportsFlag';
import { useExportStatusMap } from '../fieldReview/useExportStatusMap';

// Column widths in percent; each plan totals exactly 100. The Export column exists only in the Completed view.
export const QUEUE_COLUMN_WIDTHS = { base: [17, 9, 15, 7, 14, 12, 14, 12], withExport: [16, 8, 13, 6, 12, 10, 11, 12, 12] } as const;
const AUTO_REFRESH_MS = 45_000; // 30-60 s window midpoint

type ChipKey = ReviewStatus | 'MyWork';
const CHIP_KEYS: ChipKey[] = ['NeedsReview', 'InReview', 'Approved', 'Rejected', 'MyWork'];
type ChipDef = { key: ChipKey; label: string; count: number };

function formatClock(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

/** Confidence bands: High >= 90, Medium 70-89, Low < 70. */
function confidenceTone(pct: number): 'good' | 'medium' | 'low' {
  if (pct >= 90) return 'good';
  if (pct >= 70) return 'medium';
  return 'low';
}

function confidenceLabel(t: 'good' | 'medium' | 'low') {
  return t === 'good' ? 'High' : t === 'medium' ? 'Medium' : 'Low';
}

const STATUS_CHIP_TONES: Record<string, 'warning' | 'info' | 'success' | 'danger'> = {
  NeedsReview: 'warning',
  InReview: 'info',
  Approved: 'success',
  Rejected: 'danger',
};

// Grid templates are module-level so their identity is stable across renders. Syncfusion renders them as
// React portals; re-creating them on every render can leave template cells empty after a data swap.
export const renderConfidenceCell = (row: ReviewQueueItemViewModel) => {
  // No server confidence shows the shared placeholder (via ConfidenceText), never a misleading 0% Low.
  if (row.confidencePct === null || row.confidencePct === undefined) return <ConfidenceText value={null} />;
  return (
    <span className={`review-queue__confidence review-queue__confidence--${confidenceTone(row.confidencePct)}`}>
      {row.confidencePct}% · {confidenceLabel(confidenceTone(row.confidencePct))}
    </span>
  );
};
export const renderClassificationConfidenceCell = (row: ReviewQueueItemViewModel) => <ConfidenceText value={row.classificationConfidenceRaw} />;
export const renderExtractionConfidenceCell = (row: ReviewQueueItemViewModel) => <ConfidenceText value={row.extractionConfidenceRaw} />;
export const renderReviewProgressCell = (row: ReviewQueueItemViewModel) => <span>{row.reviewProgress ?? '—'}</span>;
export const renderStatusCell = (row: ReviewQueueItemViewModel) => {
  const label = formatLifecycleStatus(row.statusLabel);
  return (
    <span
      className={`e-chip review-queue-chip review-queue-chip--${STATUS_CHIP_TONES[row.status] ?? 'neutral'}`}
      aria-label={label === MISSING_TEXT ? 'Status not available' : undefined}
    >
      {label}
    </span>
  );
};
export const renderDocumentNameCell = (row: ReviewQueueItemViewModel) => <DocumentNameCell name={row.name} fallback={row.id} />;
export const renderDocumentTypeCell = (row: ReviewQueueItemViewModel) => (
  <MetadataText value={row.documentType} missingLabel="Document type not available" />
);
export const renderSchemaNameCell = (row: ReviewQueueItemViewModel) => (
  <MetadataText value={row.schemaName} missingLabel="Schema name not available" />
);
export const renderSchemaVersionCell = (row: ReviewQueueItemViewModel) => (
  <MetadataText value={row.schemaVersion} missingLabel="Schema version not available" />
);
export const renderExportCell = (row: ReviewQueueItemViewModel) => (row.exportStatus === undefined || row.exportStatus === null ? <span aria-label="No export">—</span> : <ExportStatusBadge status={row.exportStatus} />);
export const renderUpdatedCell = (row: ReviewQueueItemViewModel) => <span>{new Date(row.updatedAt).toLocaleString()}</span>;

export function ReviewQueuePage() {
  const { canRead } = usePermissions();
  if (!canRead) {
    return (
      <div className="review-queue" aria-label="Review queue">
        <h1>Review Queue</h1>
        <p role="alert">You do not have permission to view the review queue.</p>
      </div>
    );
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return <ReviewQueueWorkbench />;
}

function ReviewQueueWorkbench() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const statsQuery = useReviewStatsQuery();
  const byStatus: Record<string, number> = (statsQuery.data?.byStatus ?? {}) as Record<string, number>;

  // URL is the source of truth for the selected filter: /reviews/queue?status=NeedsReview
  const urlStatus = searchParams.get('status') as ChipKey | null;
  const activeChip: ChipKey = urlStatus && CHIP_KEYS.includes(urlStatus) ? urlStatus : 'NeedsReview';
  // Queue state lives in the URL so returning from a review restores filter/search/sort/page.
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(Number(searchParams.get('pageSize'))) ? Number(searchParams.get('pageSize')) : DEFAULT_PAGE_SIZE;
  const search = '';
  const sortField = searchParams.get('sort') ?? '';
  const sortDir = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';
  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    next.set('status', activeChip);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === '' ? next.delete(k) : next.set(k, v)));
    setSearchParams(next);
  };
  const setPage = (fn: (p: number) => number) => updateParams({ page: String(fn(page)) });
  const setPageSize = (n: number) => updateParams({ pageSize: String(n), page: null });
  const SORT_API: Record<string, NonNullable<ReviewQueueQuery['sortBy']>> = {
    name: 'documentName', confidencePct: 'confidence', updatedAt: 'updatedAt',
  };

  // Chip counts come from the same queue endpoint/filters as the list (pageSize 1 -> totalCount),
  // so a chip count can never disagree with the rows shown under it. Stats are only a fallback.
  const chipCountQueries = useQueries({
    queries: CHIP_KEYS.map((key) => ({
      queryKey: ['reviewQueue', 'count', key],
      queryFn: async ({ signal }: { signal?: AbortSignal }) => {
        const res = await getReviewQueue(
          { page: 1, pageSize: 1, ...(key === 'MyWork' ? { assignedTo: 'me' } : { status: [key] }) },
          signal,
        );
        return res.data.totalCount;
      },
      staleTime: 0,
      refetchOnMount: 'always' as const,
      refetchInterval: AUTO_REFRESH_MS,
    })),
  });
  const chipLabels: Record<ChipKey, string> = {
    NeedsReview: 'Needs Review', InReview: 'In Review', Approved: 'Completed', Rejected: 'Rejected', MyWork: 'My Work',
  };
  const chips: ChipDef[] = CHIP_KEYS.map((key, i) => ({
    key,
    label: chipLabels[key],
    count: chipCountQueries[i].data ?? (key === 'MyWork' ? 0 : byStatus[key] ?? 0),
  }));

  // Primitive-only key: reloads on status / page / pageSize change.
  const queueQuery = useQuery({
    queryKey: ['reviewQueue', activeChip, page, pageSize, search, sortField, sortDir],
    queryFn: async ({ signal }) => {
      const res = await getReviewQueue(
        {
          page,
          pageSize,
          ...(search ? { search } : {}),
          ...(SORT_API[sortField] ? { sortBy: SORT_API[sortField], sortDirection: sortDir } : {}),
          ...(activeChip === 'MyWork' ? { assignedTo: 'me' } : { status: [activeChip] }),
        },
        signal,
      );
      return {
        // Raw rows are kept; they are mapped below so the confidence can come from the repository (single source).
        rawItems: res.data.items,
        totalCount: res.data.totalCount,
      };
    },
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: AUTO_REFRESH_MS,
  });

  // Rebuild the grid only when the rows actually changed. Keying on the fetch timestamp rebuilt it on every
  // 45 s refresh and focus refetch even when the data was identical, which showed up as a flash.
  const confidenceIndex = useDocumentConfidenceIndex();
  // Export status is shown only for the Completed (Approved) view; other views never request it.
  const showExport = EXPORTS_ENABLED && activeChip === 'Approved';
  const exportMap = useExportStatusMap(showExport);
  const mappedItems = useMemo(
    () => (queueQuery.data?.rawItems ?? []).map((item) => {
      const row = toQueueItemViewModel(item, repositoryConfidenceFor(item, confidenceIndex.data));
      return showExport ? { ...row, exportStatus: exportMap.get(row.documentId ?? '') ?? 'NotExported' } : row;
    }),
    [queueQuery.data?.rawItems, confidenceIndex.data, showExport, exportMap],
  );
  const rowsSignature = mappedItems.map((row) => `${row.id}:${row.status}:${row.updatedAt}:${row.assignee ?? ''}:${row.exportStatus ?? ''}:${row.confidencePct}:${row.documentType}:${row.schemaName}:${row.schemaVersion}`).join('|');
  const gridKey = useStableGridKey(`${activeChip}-${page}-${pageSize}-${rowsSignature}`, queueQuery.isPlaceholderData);
  const gridHold = useHoldHeight<HTMLDivElement>(gridKey);
  const items = mappedItems;
  // Minimum pixel widths (Document, Type, Schema, Version, Classification Confidence, Status, [Export], Updated, Actions).
  const qmin = (i: number) => (showExport ? [150, 80, 130, 70, 140, 110, 100, 120, 160] : [150, 90, 130, 70, 140, 110, 120, 160])[i];
  const qw = (i: number) => `${(showExport ? QUEUE_COLUMN_WIDTHS.withExport : QUEUE_COLUMN_WIDTHS.base)[i]}%`;
  const totalCount = queueQuery.data?.totalCount ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const lastUpdated = queueQuery.dataUpdatedAt ? new Date(queueQuery.dataUpdatedAt) : null;

  const selectChip = (key: ChipKey) => {
    setSearchParams({ status: key });
  };

  const openReview = (reviewId: string) =>
    navigate(`/reviews/${reviewId}/workspace`, { state: { fromQueue: `?${searchParams.toString() || `status=${activeChip}`}` } });

  const [historyDocId, setHistoryDocId] = useState<string | null>(null);
  const closeHistory = useCallback(() => setHistoryDocId(null), []);
  const openHistory = async (reviewId: string) => {
    try {
      const res = await getReviewWorkspace(reviewId);
      setHistoryDocId(res.data.review.documentId);
    } catch {
      openReview(reviewId);
    }
  };

  // Assign / Reassign opens the dialog in place (it used to navigate to the review). The queue row has no
  // rowVersion, so it is read from the review workspace first and sent with the request (optimistic concurrency).
  const { canAssign, canManage } = usePermissions();
  const queryClient = useQueryClient();
  const authUser = useAppSelector((state) => state.auth.user);
  const [assignTarget, setAssignTarget] = useState<{ reviewId: string; rowVersion: string; reassign: boolean } | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const closeAssign = useCallback(() => { setAssignTarget(null); setAssignError(null); }, []);

  const openAssign = async (row: ReviewQueueItemViewModel) => {
    setQueueNotice(null);
    try {
      const res = await getReviewWorkspace(row.id);
      const review = res.data.review;
      const lockedByOther = Boolean(review.lock) && !review.lock?.isOwnedByCaller;
      if (lockedByOther && !canManage) {
        setQueueNotice('This review is locked by another reviewer. You need Review.Manage permission to reassign it.');
        return;
      }
      setAssignError(null);
      setAssignTarget({ reviewId: row.id, rowVersion: review.rowVersion, reassign: Boolean(review.assignedTo) });
    } catch (error) {
      setQueueNotice(error instanceof ReviewApiError && error.status === 403
        ? 'You do not have permission to assign this review.'
        : 'Unable to load the review for assignment. Please try again.');
    }
  };

  const submitAssign = async (reviewerId: string, comments: string) => {
    if (!assignTarget) return;
    setAssignSubmitting(true);
    setAssignError(null);
    try {
      if (assignTarget.reassign) {
        await reassignReview(assignTarget.reviewId, { toReviewerId: reviewerId, reason: comments || 'Reassigned from review queue', notes: comments || undefined, rowVersion: assignTarget.rowVersion, correlationId: newCorrelationId() });
      } else {
        await assignReview(assignTarget.reviewId, { reviewerId, notes: comments || undefined, rowVersion: assignTarget.rowVersion, correlationId: newCorrelationId() });
      }
      setAssignTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
    } catch (error) {
      setAssignError(error instanceof ReviewApiError
        ? error.status === 409 ? 'This review changed since it was loaded. Close this dialog and try again.'
          : error.status === 403 ? 'You do not have permission to assign this review.'
            : error.status === 422 ? (error.problem?.detail ?? error.problem?.title ?? 'The assignment failed validation.')
              : error.message
        : 'Unable to assign this review.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const openDocumentViewer = async (reviewId: string) => {
    try {
      const res = await getReviewWorkspace(reviewId);
      const docId = res.data.review.documentId;
      navigate(`/documents/${docId}/viewer`);
    } catch {
      // Document id could not be resolved; stay on the queue rather than open a wrong document.
    }
  };

  // Latest handlers live in a ref so renderActions can keep a stable identity.
  const actionsRef = useRef({ openReview, openHistory, openDocumentViewer, openAssign, canAssign });
  actionsRef.current = { openReview, openHistory, openDocumentViewer, openAssign, canAssign };

  const renderActions = useCallback((row: ReviewQueueItemViewModel) => {
    // Phase 6: Continue Review remains the dedicated primary button.
    // Actions menu contains only secondary actions without duplicating primary action:
    // Assign/Reassign (opens a dialog), View History, Open Document.
    const items = [
      { id: 'openDocument', text: 'Open Document' },
      { id: 'history', text: 'View History' },
      ...(actionsRef.current.canAssign && (row.status === 'NeedsReview' || row.status === 'InReview') ? [{ id: 'assign', text: row.assignee ? 'Reassign Review' : 'Assign Review' }] : []),
    ];
    const primaryLabel = row.status === 'NeedsReview' || row.status === 'InReview' ? 'Review' : 'View';
    return (
      <div className="review-queue__actions">
        <SplitButtonComponent
          items={items}
          cssClass="e-outline review-queue__split"
          content={primaryLabel}
          click={() => actionsRef.current.openReview(row.id)}
          select={(args: MenuEventArgs) => {
            if (args.item.id === 'history') void actionsRef.current.openHistory(row.id);
            else if (args.item.id === 'openDocument') void actionsRef.current.openDocumentViewer(row.id);
            else if (args.item.id === 'assign') void actionsRef.current.openAssign(row);
            else actionsRef.current.openReview(row.id);
          }}
        />
      </div>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="review-queue review-queue--workbench" aria-label="Review queue">
      <ReviewOutcomeNotice />
      <ReprocessingNotice />
      <header className="review-queue__header">
        <h1>Review Queue</h1>
        <p className="review-queue__subtitle">Review and validate extracted documents</p>
        {queueNotice ? <p role="alert" className="review-dialog__error">{queueNotice}</p> : null}
        {lastUpdated && (
          <span className="review-queue__last-updated" aria-live="polite">
            Last Updated: {formatClock(lastUpdated)}
          </span>
        )}
      </header>

      <div className="repository-kpis" role="tablist" aria-label="Filter by review status">
        {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={activeChip === c.key}
              aria-label={`${c.label}: ${c.count}`}
              className={`repository-kpi${activeChip === c.key ? ' repository-kpi--active' : ''}`}
              onClick={() => selectChip(c.key)}
            >
              <span className="repository-kpi__count">{c.count}</span>
              <span className="repository-kpi__label">{c.label}</span>
            </button>
        ))}
      </div>

      {queueQuery.isError ? (
        <CardComponent>
          <div role="alert" className="review-queue__error">
            <p>{queueQuery.error instanceof Error ? queueQuery.error.message : 'Unable to load the review queue.'}</p>
            <ButtonComponent onClick={() => { void queueQuery.refetch(); }}>Retry</ButtonComponent>
          </div>
        </CardComponent>
      ) : queueQuery.isPending ? (
        <div role="status" aria-label="Loading review queue…">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonComponent key={i} width="100%" height="44px" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <CardComponent>
          <div className="review-queue__empty" aria-live="polite">
            {(() => {
              const message = search ? QUEUE_EMPTY_SEARCH_MESSAGE : QUEUE_EMPTY_MESSAGES[activeChip];
              return (
                <>
                  <h2>{message.title}</h2>
                  <p>{message.description}</p>
                  <div className="review-queue__empty-actions">
                    {!search && activeChip === 'NeedsReview' ? <ButtonComponent onClick={() => selectChip('MyWork')}>View My Work</ButtonComponent> : null}
                    {!search && activeChip !== 'NeedsReview' ? <ButtonComponent onClick={() => selectChip('NeedsReview')}>View Needs Review</ButtonComponent> : null}
                    {!search ? <ButtonComponent onClick={() => navigate(AppRoutes.documentsRepository)}>Open Documents</ButtonComponent> : null}
                  </div>
                </>
              );
            })()}
          </div>
        </CardComponent>
      ) : (
        <>
          <CardComponent>
            <div className="review-queue__card">
            <h2 className="review-queue__card-title">Review Work Queue</h2>
            <div
              className={`repository-grid-shell review-queue__grid${queueQuery.isPlaceholderData ? ' review-queue__grid--loading' : ''}`}
              aria-label="Review work items"
              aria-busy={queueQuery.isPlaceholderData}
              ref={gridHold.ref}
              style={{ cursor: 'default', ...gridHold.style }}
            >
              <GridComponent
                id="review-queue-grid"
                key={gridKey}
                sortSettings={sortField ? { columns: [{ field: sortField, direction: sortDir === 'desc' ? 'Descending' : 'Ascending' }] } : undefined}
                actionComplete={(args: { requestType?: string; columnName?: string; direction?: string }) => {
                  if (args.requestType === 'sorting') {
                    updateParams(args.columnName && args.direction
                      ? { sort: args.columnName, dir: args.direction === 'Descending' ? 'desc' : 'asc', page: null }
                      : { sort: null, dir: null });
                  }
                }}
                dataSource={items}
                allowPaging={false}
                allowSorting
                height="auto"
                gridLines="Horizontal"
                rowHeight={58}
              >
                <ColumnsDirective>
                  <ColumnDirective field="name" headerText="Document" width={qw(0)} minWidth={qmin(0)} customAttributes={{ class: 'document-name-cell' }} template={renderDocumentNameCell} />
                  <ColumnDirective field="documentType" headerText="Type" width={qw(1)} minWidth={qmin(1)} template={renderDocumentTypeCell} />
                  <ColumnDirective field="schemaName" headerText="Schema" width={qw(2)} minWidth={qmin(2)} template={renderSchemaNameCell} />
                  <ColumnDirective field="schemaVersion" headerText="Version" width={qw(3)} minWidth={qmin(3)} template={renderSchemaVersionCell} />
                  <ColumnDirective
                    field="confidencePct"
                    headerText="Classification Confidence"
                    width={qw(4)} minWidth={qmin(4)}
                    template={renderConfidenceCell}
                  />
                  {/* HIDDEN (not ready): Classification, Extraction and Review Progress columns. Cell renderers are kept above; uncomment to restore.
                  <ColumnDirective field="classificationConfidencePct" headerText="Classification" width="9%" allowSorting={false} template={renderClassificationConfidenceCell} />
                  <ColumnDirective field="extractionConfidencePct" headerText="Extraction" width="9%" allowSorting={false} template={renderExtractionConfidenceCell} />
                  <ColumnDirective field="reviewProgress" headerText="Review Progress" width="9%" allowSorting={false} template={renderReviewProgressCell} />
                  */}
                  <ColumnDirective
                    field="status"
                    headerText="Status"
                    width={qw(5)} minWidth={qmin(5)}
                    template={renderStatusCell}
                  />
                  {showExport && <ColumnDirective field="exportStatus" headerText="Export" width={qw(6)} minWidth={qmin(6)} allowSorting={false} template={renderExportCell} />}
                  <ColumnDirective
                    field="updatedAt"
                    headerText="Updated"
                    width={qw(showExport ? 7 : 6)} minWidth={qmin(showExport ? 7 : 6)}
                    template={renderUpdatedCell}
                  />
                  <ColumnDirective
                    headerText="Actions"
                    width={qw(showExport ? 8 : 7)} minWidth={qmin(showExport ? 8 : 7)}
                    allowSorting={false}
                    template={renderActions}
                  />
                </ColumnsDirective>
                <Inject services={[Sort]} />
              </GridComponent>
            </div>
            </div>
          </CardComponent>

          <PaginationFooter
            isLoading={queueQuery.isPlaceholderData || queueQuery.isPending}
            page={page}
            pageCount={pageCount}
            pageSize={pageSize}
            totalCount={totalCount}
            itemCount={items.length}
            noun="documents"
            onPageChange={(next) => setPage(() => next)}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
          <AssignReviewDialog
            open={Boolean(assignTarget)}
            onClose={closeAssign}
            submitting={assignSubmitting}
            reviewers={authUser ? [{ id: authUser.userId, displayName: `${authUser.userName} (me)` }] : []}
            error={assignError}
            onSubmit={(reviewerId, comments) => { void submitAssign(reviewerId, comments); }}
          />
          {historyDocId ? <DocumentHistoryPanel documentId={historyDocId} open onClose={closeHistory} /> : null}
    </div>
  );
}
