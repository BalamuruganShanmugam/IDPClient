import { useEffect, useState } from 'react';
import { exportSchemaPackage } from '../api/exportPackageApi';
import { downloadSchemaFile } from '../../api/schemaHttpClient';
import { ModalShell } from './ModalShell';
import { getSchemaDisplayName } from '../schemaDisplay';
import type { PackageExportResponse, SchemaPackageDto } from '../models';

export function PackageExportDialog({ packageItem, onClose, onResult, onDownload, onDownloaded, onFailed }: { packageItem: SchemaPackageDto; onClose: () => void; onResult?: (message: string) => void; onDownloaded?: () => void; onFailed?: () => void; onDownload?: (downloadUrl: string) => void }) {
  const [response, setResponse] = useState<PackageExportResponse | null>(null);
  const [failure, setFailure] = useState('');

  async function download() {
    if (!response) return;
    try {
      await downloadSchemaFile(response.download.downloadUrl, response.download.fileName);
      onResult?.(`${getSchemaDisplayName(packageItem)} download started.`);
      onDownloaded?.();
      onClose();
    } catch (error) {
      setFailure((error as Error).message);
      onResult?.(`Export failed: ${(error as Error).message}`);
      onFailed?.();
    }
  }

  useEffect(() => {
    let active = true;
    exportSchemaPackage(packageItem)
      .then((result) => { if (active) { setResponse(result); onResult?.(`${getSchemaDisplayName(packageItem)} export ready.`); onDownload?.(result.download.downloadUrl); } })
      .catch((error: Error) => { if (active) { setFailure(error.message); onResult?.(`Export failed: ${error.message}`); onFailed?.(); } });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageItem]);

  const name = getSchemaDisplayName(packageItem);
  return (
    <ModalShell label="Export Package Dialog" width="520px" onClose={onClose}>
      <h2>Export Package</h2>
      {failure && <p role="alert">{failure}</p>}
      <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '6px 16px', margin: '12px 0' }}>
        <dt>Package</dt><dd style={{ margin: 0 }}>{name}</dd>
        <dt>Version</dt><dd style={{ margin: 0 }}>{response?.packageVersion ?? packageItem.packageVersion}</dd>
        <dt>Export File</dt><dd style={{ margin: 0 }}>{response?.download.fileName ?? 'Preparing…'}</dd>
      </dl>
      {response && <p role="status">Export ready: {response.download.fileName} (package {response.packageVersion}, schema {response.schemaVersion})</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
        <button type="button" onClick={onClose}>Close</button>
        {response && <button type="button" className="e-btn e-primary" onClick={() => void download()}>Download Package</button>}
      </div>
    </ModalShell>
  );
}

export function PackageExportShell({ packageItem, onDownload }: { packageItem: SchemaPackageDto; onDownload?: (downloadUrl: string) => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <section aria-label="Package Export Shell">
      <button type="button" onClick={() => setOpen(true)} disabled={!packageItem.permissions.allowedActions.includes('export')}>Export Package</button>
      <p role="status" aria-live="polite">{message}</p>
      {open && <PackageExportDialog packageItem={packageItem} onClose={() => setOpen(false)} onResult={setMessage} onDownload={onDownload} />}
    </section>
  );
}
