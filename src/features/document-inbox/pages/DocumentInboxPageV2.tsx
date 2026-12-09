import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useHasPermission } from '@/app/access/SectionGuard';
import { AppCard, AppGrid, AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState } from '@/shared/components/StateViews';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, PaginationFooter } from '@/shared/components/PaginationFooter';
import { StatusBadge } from '@/features/document-status';
import { reprocessingTitle, useReprocessingDocuments } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { DocumentNameCell } from '@/shared/components/DocumentNameCell';
import { ConfidenceText, MetadataText } from '@/shared/metadata';
import { columnAlign, columnMinWidth, columnWidth } from './repositoryColumns';
import { sourceLabel } from './documentSources';
import { DocumentMoreMenu } from './DocumentMoreMenu';
// HIDDEN (Integration module not complete): export UI is commented out, not removed. Re-enable together with the Integration module.
import { ExportStatusBadge } from '@/features/review-workspace/fieldReview/ExportStatusBadge';
import { EXPORT_STATUSES, EXPORT_STATUS_PRESENTATION } from '@/features/review-workspace/fieldReview/exportStatus';
import { EXPORTS_ENABLED, showsExportStatus } from '@/features/review-workspace/fieldReview/exportsFlag';
import { useExportIdMap, useExportStatusMap } from '@/features/review-workspace/fieldReview/useExportStatusMap';
import { ExportDrawer } from '@/features/review-workspace/fieldReview/ExportDrawer';
import { ExportBadgeButton } from '@/features/review-workspace/fieldReview/ExportBadgeButton';
import { toExportStatus } from '@/features/review-workspace/fieldReview/exportStatus';
import { normalizeRepositoryStatus } from '@/modules/document-repository/documentRepository.inbox.service';
import { consumeQueuedRepositoryFocusDocumentId } from '@/services/uploadIntent.service';
import { buildDocumentWorkspaceRoute } from '@/modules/document-repository/routes';
import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { REPOSITORY_EMPTY_FILTERED_MESSAGE, REPOSITORY_EMPTY_MESSAGES, REPOSITORY_STATUS_LABELS } from '@/modules/document-repository/types';
import type { RepositoryActiveStatus, RepositoryBusinessStatus, RepositoryInboxDocument, RepositorySortKey } from '@/modules/document-repository/types';
import {
  ButtonComponent,
  ColumnDirective,
  ColumnsDirective,
  DropDownListComponent,
  GridComponent,
  Inject,
  Resize,
  SkeletonComponent,
  TextBoxComponent,
} from '@/modules/document-repository/components/syncfusion';
import { ReprocessDialog, describeReprocessResult } from '@/features/documents/reprocess/ReprocessDialog';
import { DocumentRowAction } from '@/features/documents/reprocess/DocumentRowAction';
import { notifyReprocessingChanged } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { useQueryClient } from '@tanstack/react-query';

const defaultPageSize = DEFAULT_PAGE_SIZE;
const searchDebounceMs = 300;

const statusFilters: Array<{ label: string; value: 'All' | RepositoryActiveStatus }> = [
  { label: 'All Documents', value: 'All' },
  { label: 'Processing', value: 'Processing' },
  { label: 'Review Required', value: 'ReviewRequired' },
  { label: 'In Review', value: 'InReview' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Failed', value: 'Failed' },
];

// HIDDEN until S-009A Export Runtime / Deliveries ship: the Export status filter is not rendered (code kept for reuse).
const EXPORT_FILTER_VISIBLE = false;
const exportFilters = [{ label: 'All Export Statuses', value: 'All' }, ...EXPORT_STATUSES.map((value) => ({ label: EXPORT_STATUS_PRESENTATION[value].label, value }))];

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
function parseDate(value?: string) {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}
function formatDate(value?: string) {
  const parsed = parseDate(value);
  return parsed ? dateFormatter.format(parsed) : '—';
}
function DateCell({ value }: { value?: string }) {
  const parsed = parseDate(value);
  return <span title={parsed ? dateTimeFormatter.format(parsed) : undefined}>{formatDate(value)}</span>;
}

type FilterChoice = { value: string; text: string };

/** "All …" first, then the loaded values; the selected value is kept even when no loaded document has it (e.g. an old link). */
function filterChoices(allLabel: string, values: string[] | undefined, selected: string, label: (value: string) => string = (value) => value): FilterChoice[] {
  const set = new Set(values ?? []);
  if (selected !== 'All') set.add(selected);
  return [{ value: 'All', text: allLabel }, ...[...set].map((value) => ({ value, text: label(value) }))];
}

// Module-level so the template identity is stable across renders (Syncfusion renders templates as portals).
const renderDocumentNameCell = (row: RepositoryInboxDocument) => <DocumentNameCell name={row.displayFileName} fallback={row.documentId} />;

function formatCount(value: number | undefined) {
  return (value ?? 0).toLocaleString();
}

function downloadCsv(filename: string, rows: RepositoryInboxDocument[]) {
  const header = ['Document Id', 'Document', 'Type', 'Schema', 'Status', 'Progress', 'Source', 'Received'];
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [
    header.map(escape).join(','),
    ...rows.map((row) => [
      row.documentId,
      row.displayFileName,
      row.documentType,
      row.schemaName,
      REPOSITORY_STATUS_LABELS[row.repositoryStatus],
      `${row.progress}%`,
      row.source,
      row.receivedAt,
    ].map(escape).join(',')),
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeout);
  }, [delayMs, value]);

  return debounced;
}

function buildFallback(page: number, pageSize: number) {
  return {
    items: [] as RepositoryInboxDocument[],
    totalItems: 0,
    page,
    pageSize,
    pageCount: 1,
    metrics: {
      totalDocuments: 0,
      processingDocuments: 0,
      needsReviewDocuments: 0,
      inReviewDocuments: 0,
      rejectedDocuments: 0,
      completedDocuments: 0,
      failedDocuments: 0,
      averageConfidence: 0,
    },
  };
}

function RepositorySkeleton() {
  return (
    <AppPage>
      <AppGrid>
        <section className="repository-inbox">
          <header className="repository-inbox__header">
            <div className="repository-inbox__heading-block">
              <SkeletonComponent width="96px" height="18px" />
              <SkeletonComponent width="170px" height="30px" />
              <SkeletonComponent width="460px" height="18px" />
            </div>
            <div className="repository-inbox__header-actions">
              <SkeletonComponent width="124px" height="44px" />
              <SkeletonComponent width="88px" height="44px" />
            </div>
          </header>

          <div className="repository-inbox__filters-row">
            <div className="repository-filters__group" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonComponent key={index} width={index === 0 ? '64px' : '116px'} height="38px" />
              ))}
            </div>
            <SkeletonComponent width="280px" height="42px" />
          </div>

          <AppCard>
            <div className="repository-grid-shell">
              <div className="repository-grid-shell__skeleton">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="repository-grid-shell__skeleton-row">
                    <SkeletonComponent width="18px" height="18px" />
                    <SkeletonComponent width="32%" height="16px" />
                    <SkeletonComponent width="14%" height="16px" />
                    <SkeletonComponent width="20%" height="16px" />
                    <SkeletonComponent width="14%" height="16px" />
                    <SkeletonComponent width="16%" height="16px" />
                    <SkeletonComponent width="12%" height="16px" />
                    <SkeletonComponent width="12%" height="16px" />
                  </div>
                ))}
              </div>
            </div>
          </AppCard>
        </section>
      </AppGrid>
    </AppPage>
  );
}

export function DocumentInboxPageV2() {
  const navigate = useNavigate();
  const canUpload = useHasPermission('Documents.Upload');
  // Each row offers one action: Reprocess (in review, processing failed) or Retry Export (export failed).
  const canClassify = useHasPermission('Documents.Classify');
  const [reprocessNotice, setReprocessNotice] = useState<string | null>(null);
  const [reprocessId, setReprocessId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const searchInput = params.get('q') ?? '';
  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  // Drain the post-upload focus hint so it cannot leak into a later visit; the new document is
  // already the first row (newest first) and is rendered like every other row.
  useState(() => consumeQueuedRepositoryFocusDocumentId());
  const rawStatus = params.get('status');
  const status: 'All' | RepositoryBusinessStatus = rawStatus && rawStatus !== 'All' ? normalizeRepositoryStatus(rawStatus) : 'All';
  const documentType = params.get('type') ?? 'All';
  const schemaName = params.get('schema') ?? 'All';
  const source = params.get('source') ?? 'All';
  // The Filters panel starts open when a link already carries a Type, Schema or Source filter, so the filter is visible.
  const [filtersOpen, setFiltersOpen] = useState(documentType !== 'All' || schemaName !== 'All' || source !== 'All');
  // HIDDEN (Integration module not complete): a stale ?export= URL must not filter an invisible control.
  const exportStatus = EXPORT_FILTER_VISIBLE ? (params.get('export') ?? 'All') : 'All';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(Number(params.get('pageSize'))) ? Number(params.get('pageSize')) : defaultPageSize;
  const sortBy: RepositorySortKey = 'receivedAtDesc';

  const updateParams = (changes: Record<string, string | undefined>, resetPage = true) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value && value !== 'All' && !(key === 'page' && value === '1')) next.set(key, value); else next.delete(key);
      });
      if (resetPage && !('page' in changes)) next.delete('page');
      return next;
    }, { replace: true });
  };
  const setStatus = (value: 'All' | RepositoryBusinessStatus) => updateParams({ status: value });
  const setPage = (updater: number | ((current: number) => number)) => updateParams({ page: String(typeof updater === 'function' ? updater(page) : updater) }, false);

  const debouncedSearch = useDebouncedValue(searchInput, searchDebounceMs);

  useEffect(() => {
    setSearchText(debouncedSearch);
    if ((params.get('q') ?? '') !== debouncedSearch) updateParams({ q: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const repositoryQuery = useDocumentRepositoryInboxQuery({
    page,
    pageSize,
    searchText,
    status,
    sortBy,
    source,
    documentType,
    schemaName,
    exportStatus: 'All',
    confidenceBand: 'All',
    assignedReviewer: 'All',
  });

  const repository = repositoryQuery.data ?? buildFallback(page, pageSize);
  const exportMap = useExportStatusMap();
  const exportIds = useExportIdMap();
  const [openExportId, setOpenExportId] = useState<string | null>(null);
  // Documents a schema change sent back for processing show "Reprocessing" until they have a fresh review.
  const reprocessing = useReprocessingDocuments();
  const reprocessingReasons = useMemo(() => new Map(reprocessing.map((d) => [d.documentId, d.reason ?? null])), [reprocessing]);
  // A document starting or finishing a reprocess changes its status too: reload the list so both agree.
  const reprocessingKey = reprocessing.map((d) => d.documentId).sort().join(',');
  const lastReprocessingKey = useRef(reprocessingKey);
  useEffect(() => {
    if (lastReprocessingKey.current === reprocessingKey) return;
    lastReprocessingKey.current = reprocessingKey;
    void repositoryQuery.refetch();
  }, [reprocessingKey, repositoryQuery]);
  const itemsWithExport = useMemo(
    () => repository.items.map((row) => ({
      ...row,
      exportStatus: showsExportStatus(row.repositoryStatus) ? toExportStatus(exportMap.get(row.documentId ?? '')) : null,
      reprocessing: reprocessingReasons.has(row.documentId ?? ''),
      reprocessingReason: reprocessingReasons.get(row.documentId ?? '') ?? null,
    })),
    [repository.items, exportMap, reprocessingReasons],
  );
  const visibleItems = exportStatus === 'All' ? itemsWithExport : itemsWithExport.filter((row) => row.exportStatus === toExportStatus(exportStatus));
  const activeFilters = [status !== 'All', searchText.trim().length > 0, documentType !== 'All', schemaName !== 'All', source !== 'All', exportStatus !== 'All'].filter(Boolean).length;

  const filterOptions = 'filterOptions' in repository ? repository.filterOptions : undefined;
  const typeChoices = filterChoices('All types', filterOptions?.documentTypes, documentType);
  const schemaChoices = filterChoices('All schemas', filterOptions?.schemaNames, schemaName);
  const sourceChoices = filterChoices('All sources', filterOptions?.sources, source, sourceLabel);
  const filterCount = [documentType, schemaName, source].filter((value) => value !== 'All').length;

  const handleOpenDocument = (documentId?: string) => {
    if (!documentId) return;
    navigate(buildDocumentWorkspaceRoute(documentId), { state: { from: `${location.pathname}${location.search}` } });
  };

  const handleRecordClick = (args: unknown) => {
    const target = (args as { target?: HTMLElement })?.target;
    if (target && target.closest('input[type="checkbox"]')) {
      return;
    }
    // The export badge opens the export drawer, and the row action button does its own thing; neither opens the document.
    if (target && target.closest('.export-badge-button, .document-row-action')) {
      return;
    }

    const row = (args as { rowData?: RepositoryInboxDocument; data?: RepositoryInboxDocument }).rowData ?? (args as { rowData?: RepositoryInboxDocument; data?: RepositoryInboxDocument }).data;
    handleOpenDocument(row?.documentId);
  };

  if (repositoryQuery.isError) {
    return (
      <ErrorState
        title="Repository unavailable"
        description={repositoryQuery.error instanceof Error ? repositoryQuery.error.message : 'Failed to load repository documents.'}
        onRetry={() => { void repositoryQuery.refetch(); }}
      />
    );
  }

  if (repositoryQuery.isPending && repository.items.length === 0) {
    return <RepositorySkeleton />;
  }

  return (
    <AppPage>
      <AppGrid>
        <section className="repository-inbox">
          <header className="repository-inbox__header">
            <div className="repository-inbox__heading-block">
              <h1>Documents</h1>
              <p className="muted">Investigate documents, extraction results and history. Review actions happen in the Review module.</p>
            </div>
            <div className="repository-inbox__header-actions">
              <ButtonComponent
                type="button"
                cssClass="e-secondary repository-inbox__action-button"
                onClick={() => downloadCsv('document-repository.csv', visibleItems)}
              >
                Export list
              </ButtonComponent>
              {canUpload ? (
                <ButtonComponent
                  type="button"
                  cssClass="e-primary repository-inbox__action-button"
                  onClick={() => navigate(AppRoutes.documentsUpload)}
                >
                  Upload
                </ButtonComponent>
              ) : null}
            </div>
          </header>

          <div className="repository-kpis repository-kpis--tabs" role="group" aria-label="Document status summary">
            {statusFilters.map((option) => {
              const active = status === option.value;
              const count = option.value === 'All'
                ? repository.metrics.totalDocuments
                : option.value === 'Processing'
                  ? repository.metrics.processingDocuments
                  : option.value === 'ReviewRequired'
                    ? repository.metrics.needsReviewDocuments
                    : option.value === 'InReview'
                      ? repository.metrics.inReviewDocuments
                      : option.value === 'Completed'
                        ? repository.metrics.completedDocuments
                        : option.value === 'Rejected'
                          ? repository.metrics.rejectedDocuments
                          : repository.metrics.failedDocuments;

              return (
                <button
                  key={option.value}
                  type="button"
                  className={`repository-kpi${active ? ' repository-kpi--active' : ''}`}
                  aria-pressed={active}
                  aria-label={`${option.label}: ${formatCount(count)}`}
                  onClick={() => {
                    setStatus(option.value);
                  }}
                >
                  <span className="repository-kpi__count">{formatCount(count)}</span>
                  <span className="repository-kpi__label">{option.label}</span>
                </button>
              );
            })}
          </div>

          {EXPORT_FILTER_VISIBLE && (
          <div className="repository-inbox__filters" role="group" aria-label="Export filter">
            <label htmlFor="repository-export-filter">Export status</label>
            <select
              id="repository-export-filter"
              value={exportFilters.some((option) => option.value === exportStatus) ? exportStatus : 'All'}
              onChange={(event) => updateParams({ export: event.target.value })}
            >
              {exportFilters.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          )}

          <div className="repository-inbox__search-row">
            <div className="repository-inbox__search-box">
              <TextBoxComponent
                placeholder="Search by name, type, schema or ID"
                value={searchInput}
                showClearButton
                htmlAttributes={{ 'aria-label': 'Search documents', type: 'search' }}
                input={(args: { value?: string }) => updateParams({ q: args.value ?? '' })}
                change={(args: { value?: string }) => { if ((args.value ?? '') !== searchInput) updateParams({ q: args.value ?? '' }); }}
              />
            </div>
            <ButtonComponent
              type="button"
              cssClass={`e-secondary repository-inbox__filters-toggle${filtersOpen ? ' e-active' : ''}`}
              aria-expanded={filtersOpen}
              aria-controls="repository-filters-panel"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}
            </ButtonComponent>
          </div>

          {filtersOpen ? (
            <div id="repository-filters-panel" className="repository-inbox__filters-panel" role="group" aria-label="Document filters">
              <label className="repository-inbox__filter">
                <span>Type</span>
                <DropDownListComponent
                  dataSource={typeChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={documentType}
                  placeholder="Type"
                  htmlAttributes={{ 'aria-label': 'Type' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ type: String(args.value ?? 'All') }); }}
                />
              </label>
              <label className="repository-inbox__filter">
                <span>Schema</span>
                <DropDownListComponent
                  dataSource={schemaChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={schemaName}
                  placeholder="Schema"
                  htmlAttributes={{ 'aria-label': 'Schema' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ schema: String(args.value ?? 'All') }); }}
                />
              </label>
              <label className="repository-inbox__filter">
                <span>Source</span>
                <DropDownListComponent
                  dataSource={sourceChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={source}
                  placeholder="Source"
                  htmlAttributes={{ 'aria-label': 'Source' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ source: String(args.value ?? 'All') }); }}
                />
              </label>
              <ButtonComponent
                type="button"
                cssClass="e-flat repository-inbox__filters-clear"
                disabled={filterCount === 0}
                onClick={() => updateParams({ type: undefined, schema: undefined, source: undefined })}
              >
                Clear filters
              </ButtonComponent>
            </div>
          ) : null}

          <div className="repository-inbox__statusline">
            <span className="badge brand">{activeFilters} active filter{activeFilters === 1 ? '' : 's'}</span>
            <span className="muted">Showing {visibleItems.length} of {repository.totalItems} documents</span>
          </div>

          {reprocessNotice ? <p role="status" className="muted">{reprocessNotice}</p> : null}

          <AppCard>
            <div className="repository-grid-shell" aria-label="Document repository grid">
              {visibleItems.length === 0 ? (
                (() => {
                  // Another active filter (search/type/schema/source) means the status-specific copy would be misleading.
                  const otherFilters = searchText.trim().length > 0 || documentType !== 'All' || schemaName !== 'All' || source !== 'All' || exportStatus !== 'All';
                  const message = otherFilters ? REPOSITORY_EMPTY_FILTERED_MESSAGE : REPOSITORY_EMPTY_MESSAGES[status];
                  return <EmptyState title={message.title} description={message.description} />;
                })()
              ) : (
                <GridComponent id="document-repository-grid"
                  dataSource={visibleItems}
                  allowPaging={false}
                  allowSorting={false}
                  allowFiltering={false}
                  height="auto"
                  gridLines="Horizontal"
                  enableStickyHeader
                  rowHeight={58}
                  recordClick={handleRecordClick}
                >
                  <ColumnsDirective>
                    <ColumnDirective field="displayFileName" headerText="Name" width={columnWidth('name', EXPORTS_ENABLED)} minWidth={columnMinWidth('name')} textAlign={columnAlign('name', EXPORTS_ENABLED)} headerTextAlign={columnAlign('name', EXPORTS_ENABLED)} customAttributes={{ class: 'document-name-cell' }} template={renderDocumentNameCell} />
                    <ColumnDirective field="documentType" headerText="Type" customAttributes={{ 'data-label': 'Type' }} width={columnWidth('type', EXPORTS_ENABLED)} minWidth={columnMinWidth('type')} textAlign={columnAlign('type', EXPORTS_ENABLED)} headerTextAlign={columnAlign('type', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <MetadataText value={row.documentType} missingLabel="Document type not available" />} />
                    <ColumnDirective field="schemaName" headerText="Schema" customAttributes={{ 'data-label': 'Schema' }} width={columnWidth('schema', EXPORTS_ENABLED)} minWidth={columnMinWidth('schema')} textAlign={columnAlign('schema', EXPORTS_ENABLED)} headerTextAlign={columnAlign('schema', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <MetadataText value={row.schemaName} missingLabel="Schema not available" />} />
                    <ColumnDirective field="source" headerText="Source" customAttributes={{ 'data-label': 'Source' }} width={columnWidth('source', EXPORTS_ENABLED)} minWidth={columnMinWidth('source')} textAlign={columnAlign('source', EXPORTS_ENABLED)} headerTextAlign={columnAlign('source', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <span className="repository-source" title={row.source || undefined}>{sourceLabel(row.source)}</span>} />
                    <ColumnDirective
                      field="repositoryStatus"
                      headerText="Status"
                      customAttributes={{ 'data-label': 'Status' }}
                      width={columnWidth('status', EXPORTS_ENABLED)} minWidth={columnMinWidth('status')}
                      textAlign={columnAlign('status', EXPORTS_ENABLED)} headerTextAlign={columnAlign('status', EXPORTS_ENABLED)}
                      template={(row: RepositoryInboxDocument & { reprocessing?: boolean; reprocessingReason?: string | null }) => (row.reprocessing
                        ? <span className="pill p-warn" title={reprocessingTitle(row.reprocessingReason)}>Reprocessing</span>
                        : <StatusBadge state={row.repositoryStatus === 'Ready' ? 'ReviewRequired' : row.repositoryStatus} />)}
                    />
                    {EXPORTS_ENABLED && (
                      <ColumnDirective field="exportStatus" headerText="Export" customAttributes={{ 'data-label': 'Export' }} width={columnWidth('export', true)} minWidth={columnMinWidth('export')} textAlign={columnAlign('export', true)} headerTextAlign={columnAlign('export', true)} template={(row: RepositoryInboxDocument) => (showsExportStatus(row.repositoryStatus) ? <ExportBadgeButton status={row.exportStatus} exportId={exportIds.get(row.documentId ?? '')} onOpen={setOpenExportId} /> : <span aria-label="No export">—</span>)} />
                    )}
                    <ColumnDirective field="confidence" headerText="Classification" customAttributes={{ 'data-label': 'Classification' }} width={columnWidth('confidence', EXPORTS_ENABLED)} minWidth={columnMinWidth('confidence')} textAlign={columnAlign('confidence', EXPORTS_ENABLED)} headerTextAlign={columnAlign('confidence', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <ConfidenceText value={row.confidence} />} />
                    <ColumnDirective field="receivedAt" headerText="Created" customAttributes={{ 'data-label': 'Created' }} width={columnWidth('created', EXPORTS_ENABLED)} minWidth={columnMinWidth('created')} textAlign={columnAlign('created', EXPORTS_ENABLED)} headerTextAlign={columnAlign('created', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <DateCell value={row.receivedAt} />} />
                    <ColumnDirective field="updatedAt" headerText="Updated" customAttributes={{ 'data-label': 'Updated' }} width={columnWidth('updated', EXPORTS_ENABLED)} minWidth={columnMinWidth('updated')} textAlign={columnAlign('updated', EXPORTS_ENABLED)} headerTextAlign={columnAlign('updated', EXPORTS_ENABLED)} template={(row: RepositoryInboxDocument) => <DateCell value={row.updatedAt} />} />
                    <ColumnDirective headerText="Actions" customAttributes={{ class: 'repository-actions-cell' }} width={columnWidth('actions', EXPORTS_ENABLED)} minWidth={columnMinWidth('actions')} textAlign={columnAlign('actions', EXPORTS_ENABLED)} headerTextAlign={columnAlign('actions', EXPORTS_ENABLED)}
                      template={(row: RepositoryInboxDocument & { exportStatus?: string | null; reprocessing?: boolean }) => (row.documentId ? (
                        <div className="repository-row-actions">
                          {/* Reprocess / Retry Export need Documents.Classify, as before. */}
                          {canClassify ? (
                            <DocumentRowAction documentId={row.documentId} status={row.repositoryStatus} exportStatus={row.exportStatus} reprocessing={row.reprocessing}
                              onReprocess={setReprocessId}
                              onNotice={(text, retried) => { setReprocessNotice(text); if (retried) void queryClient.invalidateQueries({ queryKey: ['exports'] }); }} />
                          ) : null}
                          {/* Downloads: everyone who can open a document, like the viewer's Download and Export Data buttons. */}
                          <DocumentMoreMenu documentId={row.documentId} fileName={row.displayFileName ?? row.documentId} status={row.repositoryStatus} onNotice={setReprocessNotice} />
                        </div>
                      ) : null)} />
                  </ColumnsDirective>
                  <Inject services={[Resize]} />
                </GridComponent>
              )}
            </div>
          </AppCard>

          <PaginationFooter
            isLoading={repositoryQuery.isPending}
            page={repository.page}
            pageCount={repository.pageCount}
            pageSize={pageSize}
            totalCount={repository.totalItems}
            itemCount={visibleItems.length}
            noun="documents"
            onPageChange={setPage}
            onPageSizeChange={(size) => updateParams({ pageSize: size === defaultPageSize ? undefined : String(size) })}
          />
        </section>
      </AppGrid>
          {EXPORTS_ENABLED && openExportId ? <ExportDrawer exportId={openExportId} onClose={() => setOpenExportId(null)} /> : null}
          {reprocessId ? (
            <ReprocessDialog
              documentIds={[reprocessId]}
              onClose={() => setReprocessId(null)}
              onDone={(result) => {
                setReprocessId(null);
                setReprocessNotice(describeReprocessResult(result));
                notifyReprocessingChanged();
                void repositoryQuery.refetch();
              }}
            />
          ) : null}

    </AppPage>
  );
}
