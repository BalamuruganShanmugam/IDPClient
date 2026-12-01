import { useEffect, useRef, useState } from 'react';
import { UploaderComponent, type SelectedEventArgs } from '@syncfusion/ej2-react-inputs';
import { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { MessageComponent } from '@syncfusion/ej2-react-notifications';
import { useNavigate } from 'react-router-dom';

import { AppRoutes } from '@/app/routing/RouteConstants';
import { refreshRepositoryAfterUpload, uploadDocument, validateUploadFile } from '@/services/upload.service';
import { buildDocumentWorkspaceRoute } from '@/modules/document-repository/routes';
import { consumeQueuedUploadFile, queueRepositoryFocusDocumentId } from '@/services/uploadIntent.service';

export const MAX_BATCH_FILES = 20;
const CONCURRENCY = 3;

type ItemStatus = 'Ready' | 'Invalid' | 'Uploading' | 'Processing' | 'Failed';

type UploadItem = {
  key: string;
  file: File;
  status: ItemStatus;
  message?: string;
  documentId?: string;
};

let itemCounter = 0;

function toItem(file: File): UploadItem {
  const error = validateUploadFile(file);
  itemCounter += 1;
  return { key: `${itemCounter}-${file.name}`, file, status: error ? 'Invalid' : 'Ready', message: error ?? undefined };
}

export function UploadPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [notes, setNotes] = useState('');
  const [documentTypeHint, setDocumentTypeHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const itemsRef = useRef<UploadItem[]>([]);
  itemsRef.current = items;

  const patch = (key: string, change: Partial<UploadItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));

  const addFiles = (files: File[]) => {
    if (files.length === 0 || busy) return;
    const room = MAX_BATCH_FILES - itemsRef.current.length;
    setLimitMessage(files.length > room ? `You can upload up to ${MAX_BATCH_FILES} files at a time. ${files.length - Math.max(room, 0)} file(s) were not added.` : null);
    setFinished(false);
    setItems((current) => [...current, ...files.slice(0, Math.max(room, 0)).map(toItem)]);
  };

  useEffect(() => {
    const queuedFile = consumeQueuedUploadFile();
    if (queuedFile) addFiles([queuedFile]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeItem = (key: string) => setItems((current) => current.filter((item) => item.key !== key));

  const startOver = () => {
    setItems([]);
    setNotes('');
    setDocumentTypeHint('');
    setFinished(false);
    setLimitMessage(null);
  };

  const uploadOne = async (item: UploadItem) => {
    patch(item.key, { status: 'Uploading', message: undefined });
    try {
      const result = await uploadDocument({ file: item.file, notes, documentTypeHint: documentTypeHint.trim() || undefined, sourceChannel: 'web' });
      patch(item.key, { status: 'Processing', documentId: result.document.documentId, message: 'Uploaded. Processing in the background; it moves to review when ready.' });
    } catch (error) {
      patch(item.key, { status: 'Failed', message: error instanceof Error ? error.message : 'Upload failed.' });
    }
  };

  const handleSubmit = async () => {
    if (busy) return;
    const queue = itemsRef.current.filter((item) => item.status === 'Ready' || item.status === 'Failed');
    if (queue.length === 0) return;
    setBusy(true);
    setFinished(false);
    let next = 0;
    const worker = async () => {
      while (next < queue.length) {
        const item = queue[next];
        next += 1;
        await uploadOne(item);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
    await refreshRepositoryAfterUpload();
    const firstId = itemsRef.current.find((item) => item.documentId)?.documentId;
    if (firstId) queueRepositoryFocusDocumentId(firstId);
    setBusy(false);
    setFinished(true);
  };

  const uploaded = items.filter((item) => item.status === 'Processing').length;
  const failed = items.filter((item) => item.status === 'Failed').length;
  const pending = items.filter((item) => item.status === 'Ready' || item.status === 'Failed').length;

  return (
    <div className="upload-page">
      <section className="e-card upload-card upload-card--fade" aria-label="Upload documents">
        <header className="upload-header">
          <h1>Upload Documents</h1>
          <p>Submit files for extraction, classification, validation and review.</p>
          <dl className="upload-header__meta">
            <div><dt>Supported Formats</dt><dd>PDF · JPG · PNG</dd></div>
            <div><dt>Maximum File Size</dt><dd>50 MB each</dd></div>
            <div><dt>Files per Upload</dt><dd>Up to {MAX_BATCH_FILES}</dd></div>
          </dl>
        </header>
        <MessageComponent severity="Info" variant="Outlined" cssClass="upload-banner" showCloseIcon={false}>
          Documents uploaded here enter the processing pipeline automatically and may appear in Review Queue if manual verification is required.
        </MessageComponent>

        {finished ? (
          <div className="upload-batch-summary" role="status" aria-live="polite">
            <b>{uploaded} of {items.length} file(s) uploaded.</b>{' '}
            {failed > 0 ? <span className="upload-validation">{failed} failed; retry them below.</span> : 'Processing has started in the background.'}
            <div className="row">
              <ButtonComponent cssClass="e-primary" onClick={() => navigate(AppRoutes.documentsRepository)}>Go to Repository</ButtonComponent>
              <ButtonComponent cssClass="e-outline" onClick={startOver}>Upload More</ButtonComponent>
            </div>
          </div>
        ) : null}

        <div className={`upload-dropzone${isDragging ? ' is-dragging' : ''}`}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={() => setIsDragging(false)}>
          <span className="upload-dropzone__icon" aria-hidden="true">📄</span>
          <strong>Drag &amp; Drop Files</strong>
          <span className="muted">PDF, JPG, PNG · up to {MAX_BATCH_FILES} files</span>
          <span className="upload-dropzone__or">OR</span>
          <UploaderComponent
            id="upload-page-uploader"
            multiple
            autoUpload={false}
            showFileList={false}
            dropArea=".upload-dropzone"
            buttons={{ browse: 'Browse Files' }}
            allowedExtensions=".pdf,.jpg,.jpeg,.png"
            selected={(args: SelectedEventArgs) => addFiles((args.filesData ?? []).map((f) => f.rawFile as File).filter(Boolean))}
          />
          <div className="upload-selected" aria-live="polite">
            {items.length === 0 ? 'No files selected' : `${items.length} of ${MAX_BATCH_FILES} files selected`}
            {limitMessage ? <span className="upload-validation" role="alert"> {limitMessage}</span> : null}
          </div>
        </div>

        {items.length > 0 ? (
          <ul className="upload-file-list" aria-label="Selected files">
            {items.map((item) => (
              <li key={item.key} className={`upload-file upload-file--${item.status.toLowerCase()}`}>
                <div className="upload-file__main">
                  <span className="upload-file__name">{item.file.name}</span>
                  {item.message ? <small className={item.status === 'Failed' || item.status === 'Invalid' ? 'upload-validation' : 'muted'}>{item.message}</small> : null}
                </div>
                <span className="upload-file__status">{item.status}</span>
                {item.documentId ? (
                  <button type="button" className="secondary-button" onClick={() => navigate(buildDocumentWorkspaceRoute(item.documentId as string))}>View</button>
                ) : (
                  <button type="button" className="secondary-button" aria-label={`Remove ${item.file.name}`} disabled={busy} onClick={() => removeItem(item.key)}>Remove</button>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        <section className="upload-info" aria-label="Document information">
          <h2>Document Information</h2>
          <div className="upload-fields">
            <label>Document Type
              <input type="text" value={documentTypeHint} placeholder="e.g. Invoice (applies to all files)" disabled={busy} onChange={(e) => setDocumentTypeHint(e.target.value)} />
            </label>
            <label>Notes
              <input type="text" value={notes} placeholder="Optional notes (applies to all files)" disabled={busy} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </div>
        </section>
        <footer className="upload-footer">
          <ButtonComponent cssClass="e-primary e-large" disabled={busy || pending === 0} onClick={handleSubmit}>
            {busy ? 'Uploading…' : failed > 0 && pending === failed ? `Retry ${failed} Failed` : `Upload ${pending || ''} Document${pending === 1 ? '' : 's'}`.replace('  ', ' ')}
          </ButtonComponent>
        </footer>
      </section>
    </div>
  );
}
