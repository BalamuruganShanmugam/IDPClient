import { useEffect, useMemo, useState } from 'react';
import { SchemaApiError } from '../../api/schemaHttpClient';
import { importSchemaPackage, validateSchemaPackageImport, type PackageImportPreview } from '../importPackageApi';
import type { PackageImportResponse } from '../../catalog/models';
import { ModalShell } from '../../catalog/components/ModalShell';

function validateSelectedFile(fileName: string) {
  if (!fileName) return ['Choose a .zip package file to continue.'];
  return [];
}

export function PackageImportShell({ onOpenPackage, open: controlledOpen, onClose }: { onOpenPackage?: (workspaceRoute: string) => void; open?: boolean; onClose?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean | ((current: boolean) => boolean)) => {
    const next = typeof value === 'function' ? value(open) : value;
    if (controlled) { if (!next) onClose?.(); } else setInternalOpen(next);
  };
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const selectedFileName = selectedFile?.name ?? '';
  const [response, setResponse] = useState<PackageImportResponse | null>(null);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<PackageImportPreview | null>(null);
  const [checking, setChecking] = useState(false);

  // Close/reopen always starts clean: no file, no validation results, no errors.
  useEffect(() => {
    if (open) return;
    setSelectedFile(null); setBusy(false); setResponse(null); setServerErrors([]); setPreview(null); setChecking(false);
  }, [open]);

  const clientErrors = useMemo(() => validateSelectedFile(selectedFileName), [selectedFileName]);
  const hasBlockingErrors = clientErrors.length > 0 || !preview || preview.errors.length > 0 || (response?.validation.errors.length ?? 0) > 0;

  async function chooseFile(file: File | null) {
    setSelectedFile(file); setResponse(null); setServerErrors([]); setPreview(null);
    if (!file) return;
    setChecking(true);
    try {
      setPreview(await validateSchemaPackageImport(file));
    } catch (error) {
      setServerErrors([error instanceof Error ? error.message : 'Validation failed.']);
    } finally {
      setChecking(false);
    }
  }

  async function handleImport() {
    if (!selectedFile) return;
    setBusy(true);
    setServerErrors([]);
    try {
      const result = await importSchemaPackage(selectedFile);
      setResponse(result);
      setServerErrors(result.validation.errors.map((error) => error.message));
      if (result.validation.errors.length === 0) onOpenPackage?.(result.workspaceRoute);
    } catch (error) {
      setServerErrors([error instanceof SchemaApiError || error instanceof Error ? error.message : 'Import failed.']);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Import Package Shell">
      {!controlled && <button type="button" onClick={() => setOpen((value) => !value)}>Import Package</button>}
      {open && (
        <ModalShell label="Import Dialog" width="680px" onClose={() => { if (!busy) setOpen(false); }}>
          <h2>Import Package</h2>
          <label htmlFor="package-file">Package File</label>
          <input
            id="package-file"
            aria-label="Package File"
            type="file"
            accept=".zip"
            onChange={(event) => { void chooseFile(event.target.files?.[0] ?? null); }}
          />
          <p aria-label="Selected File">{selectedFileName || 'No file selected'}</p>
          <section aria-label="Import Validation Summary">
            <h3>Validation Summary</h3>
            <p>Package Source: {response?.packageSource ?? 'Imported'}</p>
            <p>Package Version: {response?.packageVersion ?? (preview?.packageVersion || '—')}</p>
            <p>Schema Version: {response?.schemaVersion ?? (preview?.schemaVersion || '—')}</p>
            <p>Field Count: {response?.validation.fieldCount ?? preview?.fieldCount ?? '—'}</p>
            <p>Mapping Count: {response?.validation.mappingCount ?? preview?.mappingCount ?? '—'}</p>
            <p>Warnings: {response?.validation.warnings.length ?? preview?.warnings.length ?? 0}</p>
            <p>Errors: {response?.validation.errors.length ?? preview?.errors.length ?? 0}</p>
            <p>Name conflicts: {preview?.conflicts?.length ?? 0}</p>
            {preview && [...preview.errors, ...(preview.conflicts ?? [])].length > 0 && <div role="alert">{[...preview.errors, ...(preview.conflicts ?? [])].map((item) => <p key={item.message}>{item.message}</p>)}</div>}
            {preview && preview.warnings.length > 0 && <ul aria-label="Import warnings">{preview.warnings.map((item) => <li key={item.message}>{item.message}</li>)}</ul>}
            {clientErrors.length > 0 && <div role="alert">{clientErrors.map((message) => <p key={message}>{message}</p>)}</div>}
            {serverErrors.length > 0 && <div role="alert">{serverErrors.map((message) => <p key={message}>{message}</p>)}</div>}
          </section>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
            <button type="button" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
            <button type="button" className="e-btn e-primary" onClick={() => void handleImport()} disabled={hasBlockingErrors || busy}>{busy ? 'Importing…' : 'Import'}</button>
          </div>
          <p aria-live="polite">{response ? `Imported package opens in the workspace at ${response.workspaceRoute}` : (checking ? 'Checking the package on the server.' : busy ? 'Uploading package to the server.' : 'Import ready.')}</p>
        </ModalShell>
      )}
    </section>
  );
}
