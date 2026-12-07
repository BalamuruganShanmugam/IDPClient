import { useEffect, useRef, useState } from 'react';
import type { AllowedActionModel } from '../../governance/packageGovernancePolicy';
import { ButtonComponent, SwitchComponent } from '@syncfusion/ej2-react-buttons';
import { SplitButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Resize } from '@syncfusion/ej2-react-grids';
import { DEFAULT_PAGE_SIZE, PaginationFooter } from '@/shared/components/PaginationFooter';
import { useSchemaCatalogQuery } from '../hooks/useSchemaCatalogQuery';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import { SchemaPackageEditor } from '../../workspace/SchemaPackageEditor';
import { DuplicatePackageDialog } from './DuplicatePackageDialog';
import { PackageExportDialog } from './PackageExportShell';
import { SchemaCreationDialog } from './SchemaCreationDialog';
import { PackageImportShell } from '../../import/components/PackageImportShell';
import { archiveSchemaPackage, getPackageUsage, hasUsage, setSchemaPackageEnabled, type PackageUsage } from '../api/schemaCatalogApi';
import { PackageUsageNotice } from './PackageUsageNotice';
import { SchemaApiError } from '../../api/schemaHttpClient';
import { ModalShell } from './ModalShell';
import { SchemaToast, type SchemaToastHandle } from './SchemaToast';
import type { SchemaPackageDto } from '../models';
import { getSchemaDisplayName, getSourceLabel } from '../schemaDisplay';

type RowDialog = { kind: 'duplicate' | 'export' | 'delete'; row: SchemaPackageDto } | null;

function sourceBadge(source: SchemaPackageDto['source']) {
  const label = getSourceLabel(source);
  const color = source === 'System' ? { background: '#e6f0ff', color: '#0b57d0' } : source === 'Imported' ? { background: '#fff1e0', color: '#b45309' } : { background: '#e3f6e8', color: '#157a3a' };
  return <span className="pill" style={{ ...color, fontWeight: 600 }}>{label}</span>;
}

function statusLabel(status: SchemaPackageDto['status']) {
  const active = status === 'Enabled';
  const color = active ? { background: '#e3f6e8', color: '#157a3a' } : { background: '#eceff3', color: '#556070' };
  return <span className="pill" style={{ ...color, fontWeight: 600 }}>{status === 'Archived' ? 'Archived' : active ? 'Active' : 'Inactive'}</span>;
}

export function SchemaCatalogGrid({ mode = 'ready' }: { mode?: 'loading' | 'error' | 'ready' }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const response = useSchemaCatalogQuery({ search: '', source: 'All', status: 'All', page, pageSize, includeArchived: showArchived }, mode);
  const [switchEpoch, setSwitchEpoch] = useState(0);
  const [rowDialog, setRowDialog] = useState<RowDialog>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const toast = useRef<SchemaToastHandle>(null);
  const gridRef = useRef<GridComponent | null>(null);
  const [, redrawCell] = useState(0);
  const [archiveReason, setArchiveReason] = useState('');
  // Documents still on a schema are shown before it is deactivated or deleted; they finish with its current definition.
  const [disableDialog, setDisableDialog] = useState<{ row: SchemaPackageDto; usage: PackageUsage } | null>(null);
  const [deleteUsage, setDeleteUsage] = useState<PackageUsage | null>(null);
  const deleteRowId = rowDialog?.kind === 'delete' ? rowDialog.row.packageId : null;
  useEffect(() => {
    setDeleteUsage(null);
    if (!deleteRowId) return;
    let current = true;
    getPackageUsage(deleteRowId).then((usage) => { if (current) setDeleteUsage(usage); }).catch(() => { /* the dialog works without it */ });
    return () => { current = false; };
  }, [deleteRowId]);
  // The editor opens in place: the address bar stays on the Admin page. Routes returned by the server end in the package id.
  const go = (route: string) => setEditingId(decodeURIComponent(route.split('/').filter(Boolean).pop() ?? ''));

  const items = response.data?.items ?? [];
  const totalCount = response.data?.totalCount ?? 0;

  if (response.isLoading) return <div data-testid="schema-skeleton">Loading schema packages…</div>;
  if (response.isError) return <section role="alert"><h1>Unable To Load Schema Packages</h1><p>{response.error?.message ?? 'Unable to load schema packages.'}</p><ButtonComponent type="button">Retry</ButtonComponent><p>Support guidance: contact your tenant administrator.</p></section>;

  // Flip enable/disable in the row's allowed actions too, so the switch stays usable and the lock state matches the new status.
  function applyStatus(row: SchemaPackageDto, status: SchemaPackageDto['status']) {
    const actions = row.permissions.allowedActions.filter((action) => action !== 'enable' && action !== 'disable');
    const toggleAction: AllowedActionModel | null = status === 'Enabled' ? 'disable' : status === 'Disabled' ? 'enable' : null;
    const permissions = { ...row.permissions, allowedActions: toggleAction ? [...actions, toggleAction] : actions };
    response.patchItem(row.packageId, { status, permissions });
    // setRowData replaces the whole row, so pass the full record; a partial patch blanks name, version and counts.
    gridRef.current?.setRowData?.(row.packageId, { ...row, status, permissions });
    redrawCell((value) => value + 1);
  }

  async function toggle(row: SchemaPackageDto, enabled: boolean) {
    if (!enabled) {
      let usage: PackageUsage | null = null;
      try {
        usage = await getPackageUsage(row.packageId);
      } catch {
        usage = null; // Deactivation never strands documents, so a failed lookup does not block it.
      }
      if (hasUsage(usage)) {
        setDisableDialog({ row, usage });
        return;
      }
    }
    await applyToggle(row, enabled);
  }

  function cancelDisable() {
    setDisableDialog(null);
    setSwitchEpoch((value) => value + 1); // puts the switch back on
  }

  async function applyToggle(row: SchemaPackageDto, enabled: boolean) {
    // Activating a schema deactivates the schema that currently handles the same document type (one active schema per type).
    const replaced = enabled ? items.find((item) => item.packageId !== row.packageId && item.status === 'Enabled' && item.documentType.toLowerCase() === row.documentType.toLowerCase()) : undefined;
    try {
      const result = await setSchemaPackageEnabled(row.packageId, enabled);
      applyStatus(row, result?.status ?? (enabled ? 'Enabled' : 'Disabled'));
      if (replaced) applyStatus(replaced, 'Disabled');
      const message = enabled
        ? (replaced ? `Schema package activated successfully. ${getSchemaDisplayName(replaced)} was deactivated because only one schema can be active for the ${row.documentType} document type.` : 'Schema package activated successfully.')
        : 'Schema package deactivated successfully.';
      toast.current?.show('Success', enabled ? 'Schema Activated' : 'Schema Deactivated', message);
      if (replaced) void response.refetch();
    } catch (error) {
      setSwitchEpoch((value) => value + 1);
      if (enabled && error instanceof SchemaApiError && error.status === 409) {
        // The server lists what is missing (for example a field or a classifier keyword).
        toast.current?.show('Warning', 'Schema Activation Blocked', `This schema cannot be activated yet.\n\n${error.message}`);
      } else {
        toast.current?.show('Error', 'Operation Failed', 'Unable to update schema status. Please try again.');
      }
    }
  }

  async function confirmDelete(row: SchemaPackageDto) {
    const reason = archiveReason.trim();
    if (!reason || deleting) return;
    setDeleting(true);
    try {
      await archiveSchemaPackage(row.packageId, reason);
      toast.current?.show('Success', 'Schema Deleted', 'Schema package was removed successfully.');
      setRowDialog(null);
      setArchiveReason('');
      await response.refetch();
    } catch (error) {
      // Only validation and conflict reasons are shown; server failures keep the generic message.
      const reason = error instanceof SchemaApiError && (error.status === 400 || error.status === 409) ? ` ${error.message}` : '';
      toast.current?.show('Error', 'Operation Failed', `Unable to delete schema.${reason}`);
    } finally {
      setDeleting(false);
    }
  }

  function actionCell(row: SchemaPackageDto) {
    const policy = getPackageGovernancePolicy(row.permissions);
    // An inactive schema is locked for Duplicate and Export until it is activated again. Edit stays open: new and duplicated
    // schemas start inactive and are configured before activation (Schema.md). Delete stays available for inactive custom or
    // imported schemas. Prebuilt schemas cannot be deleted.
    const locked = row.status === 'Disabled';
    const canDelete = row.source !== 'System' && policy.isActionAllowed('delete');
    // Actions the user may take stay in the menu; while the schema is inactive, Duplicate and Export are listed but disabled,
    // so the dropdown is never empty (an inactive prebuilt schema has no Delete either).
    const menu = [
      policy.isActionAllowed('duplicate') ? { id: 'duplicate', text: 'Duplicate', disabled: locked } : null,
      policy.isActionAllowed('export') ? { id: 'export', text: 'Export', disabled: locked } : null,
      canDelete ? { id: 'delete', text: 'Delete', disabled: false } : null,
    ].filter((item): item is { id: string; text: string; disabled: boolean } => item !== null);
    // The split button rewrites its own DOM (it wraps the button in a new element). Keeping it inside a wrapper React owns
    // lets React remove it cleanly; without the wrapper, leaving the catalog throws a removeChild NotFoundError.
    return (
      <div className="schema-catalog__actions" title={locked ? 'Activate this schema to duplicate or export it.' : undefined}>
      <SplitButtonComponent
        content="Edit"
        items={menu}
        cssClass="e-outline"
        disabled={!policy.isActionAllowed('edit') && !policy.isActionAllowed('view')}
        click={() => setEditingId(row.packageId)}
        select={(args: MenuEventArgs) => { if (!args.item.disabled) setRowDialog({ kind: args.item.id as 'duplicate' | 'export' | 'delete', row }); }}
      />
      </div>
    );
  }

  // The catalog stays mounted (hidden) while the editor is open. Syncfusion's Grid, Switch and SplitButton move DOM nodes
  // themselves, so unmounting them mid-click made React throw "removeChild ... not a child of this node".
  return (
    <>
    {editingId && <SchemaPackageEditor packageId={editingId} onClose={() => { setEditingId(null); void response.refetch(); }} />}
    <section aria-label="Schema Catalog" style={{ padding: 24, display: editingId ? 'none' : undefined }} hidden={Boolean(editingId)}>
      <header style={{ marginBottom: 24 }}>
        <h1>Schema Catalog</h1>
        <p>Manage schema packages used by document processing.</p>
        <div className="bar" style={{ gap: 12, marginTop: 16 }}>
          <ButtonComponent type="button" cssClass="e-primary" onClick={() => setCreateOpen(true)}>New Schema</ButtonComponent>
          <ButtonComponent type="button" onClick={() => setImportOpen(true)}>Import Package</ButtonComponent>
        </div>
        <p className="note" style={{ marginTop: 16 }}>Prebuilt schemas ship with Bold IDP. You can edit them and reset them to the original at any time.</p>
      </header>

      <div className="review-queue__card">
        <h2 className="review-queue__card-title">Schema Packages</h2>
        <div className="repository-grid-shell schema-catalog__grid" aria-label="Schema packages">
      <GridComponent ref={gridRef} id="schema-catalog-grid" dataSource={items} allowPaging={false} allowResizing height="auto" gridLines="Horizontal" rowHeight={58} enableStickyHeader cssClass="schema-catalog-grid">
        <ColumnsDirective>
          <ColumnDirective field="packageId" isPrimaryKey headerText="Package Name" width="32%" minWidth="200" textAlign="Left" headerTextAlign="Left" template={(row: SchemaPackageDto) => { const name = getSchemaDisplayName(row); return <b className="schema-catalog__name" title={name}>{name}</b>; }} />
          <ColumnDirective headerText="Source" width="12%" minWidth="100" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={(row: SchemaPackageDto) => sourceBadge(row.source)} />
          <ColumnDirective headerText="Version" width="10%" minWidth="80" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={(row: SchemaPackageDto) => <span className="mono" title={`Package ${row.packageVersion}`}>{row.schemaVersion}</span>} />
          <ColumnDirective headerText="Fields" width="8%" minWidth="70" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={(row: SchemaPackageDto) => <span>{row.fieldCount ?? 0}</span>} />
          <ColumnDirective headerText="Rules" width="8%" minWidth="70" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={(row: SchemaPackageDto) => <span>{row.ruleCount ?? 0}</span>} />
          <ColumnDirective headerText="Status" width="15%" minWidth="170" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={(row: SchemaPackageDto) => (
            // The Switch rewrites its own DOM. A wrapper that React owns lets the grid cell be torn down without removeChild errors.
            <span className="schema-catalog__switch" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <SwitchComponent
                key={`${row.packageId}-${switchEpoch}`}
                checked={row.status === 'Enabled'}
                disabled={row.status === 'Archived' || !(getPackageGovernancePolicy(row.permissions).isActionAllowed('enable') || getPackageGovernancePolicy(row.permissions).isActionAllowed('disable'))}
                change={(args: { checked?: boolean }) => { void toggle(row, Boolean(args.checked)); }}
                htmlAttributes={{ 'aria-label': `Enable ${getSchemaDisplayName(row)}` }}
              />
              {statusLabel(row.status)}
            </span>
          )} />
          <ColumnDirective headerText="Actions" width="15%" minWidth="130" textAlign="Center" headerTextAlign="Center" customAttributes={{ class: 'schema-catalog__col--center' }} template={actionCell} />
        </ColumnsDirective>
        <Inject services={[Resize]} />
      </GridComponent>
        </div>
      </div>
      <PaginationFooter
        page={page}
        pageCount={Math.max(1, Math.ceil(totalCount / pageSize))}
        pageSize={pageSize}
        totalCount={totalCount}
        itemCount={items.length}
        noun="schema packages"
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      />

      <div className="bar" style={{ gap: 12, marginTop: 16 }}>
        <SwitchComponent checked={showArchived} change={(args: { checked?: boolean }) => { setShowArchived(Boolean(args.checked)); setPage(1); }} htmlAttributes={{ 'aria-label': 'Show archived' }} />
        <span>Show archived packages</span>
      </div>
      <p className="note" style={{ marginTop: 16 }}>
        Disabled types are not offered in the classifier or in Review. Documents of a disabled type go to review as Unknown.
      </p>

      <SchemaToast ref={toast} />
      <SchemaCreationDialog open={createOpen} onClose={() => setCreateOpen(false)} onLaunch={(route) => { setCreateOpen(false); setPage(1); void response.refetch(); go(route); }} onCreated={(name) => { setCreateOpen(false); setPage(1); void response.refetch(); toast.current?.show('Success', 'Schema Created', `${name} was created successfully.`); }} />
      <PackageImportShell open={importOpen} onClose={() => setImportOpen(false)} onImported={(result) => { setPage(1); void response.refetch(); toast.current?.show('Success', 'Package Imported', `${result.packageName} was imported${result.status === 'Enabled' ? ' and is active' : ''}.`); }} onOpenPackage={(route) => { setImportOpen(false); go(route); }} />
      {rowDialog?.kind === 'duplicate' && <DuplicatePackageDialog open packageItem={rowDialog.row} onClose={() => setRowDialog(null)} onOpenPackage={(route) => { setRowDialog(null); void response.refetch(); go(route); }} />}
      {rowDialog?.kind === 'export' && <PackageExportDialog packageItem={rowDialog.row} onClose={() => setRowDialog(null)} onDownloaded={() => toast.current?.show('Success', 'Export Ready', 'Package download started.')} onFailed={() => toast.current?.show('Error', 'Operation Failed', 'Package export failed.')} />}
      {rowDialog?.kind === 'delete' && (
        <ModalShell label="Delete Package Dialog" width="460px" role="alertdialog" onClose={() => { if (!deleting) { setRowDialog(null); setArchiveReason(''); } }}>
          <h2>Delete Schema</h2>
          <p>Are you sure you want to delete "{getSchemaDisplayName(rowDialog.row)}"?</p>
          <p className="note">This removes the package from the catalog. Package Type: {getSourceLabel(rowDialog.row.source)}</p>
          {hasUsage(deleteUsage) && <PackageUsageNotice usage={deleteUsage} action="delete" />}
          <label htmlFor="archive-reason" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Reason</label>
          <input id="archive-reason" aria-label="Reason" style={{ width: '100%' }} value={archiveReason} onChange={(event) => setArchiveReason(event.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
            <button type="button" disabled={deleting} onClick={() => { setRowDialog(null); setArchiveReason(''); }}>Cancel</button>
            <button type="button" className="e-btn e-danger" disabled={!archiveReason.trim() || deleting} onClick={() => { void confirmDelete(rowDialog.row); }}>{deleting ? 'Deleting…' : 'Confirm Delete'}</button>
          </div>
        </ModalShell>
      )}
      {disableDialog && (
        <ModalShell label="Deactivate Package Dialog" width="480px" role="alertdialog" onClose={cancelDisable}>
          <h2>Deactivate Schema</h2>
          <p>Deactivate "{getSchemaDisplayName(disableDialog.row)}"?</p>
          <PackageUsageNotice usage={disableDialog.usage} action="deactivate" />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
            <button type="button" onClick={cancelDisable}>Cancel</button>
            <button type="button" className="e-btn e-primary" onClick={() => { const row = disableDialog.row; setDisableDialog(null); void applyToggle(row, false); }}>Deactivate</button>
          </div>
        </ModalShell>
      )}
    </section>
    </>
  );
}
