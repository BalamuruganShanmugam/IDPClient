import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshRepositoryAfterUpload, uploadDocument, validateUploadFile } from '@/services/upload.service';
import { errorText } from '@/services/apiClient';
import { monitoringKeys } from '@/modules/monitoring/useMonitoringQueries';

type Outcome = { name: string; ok: boolean; message: string };

/** Home drop zone (R2): same validation and upload service as the Upload page; refreshes Home after an upload. */
export function UploadDropZone({ onUploaded }: { onUploaded?: () => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [dragging, setDragging] = useState(false);

  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    const results: Outcome[] = [];
    for (const file of files) {
      const refused = validateUploadFile(file);
      if (refused) {
        results.push({ name: file.name, ok: false, message: refused });
        continue;
      }
      try {
        const result = await uploadDocument({ file, sourceChannel: 'drag-and-drop' });
        results.push({ name: file.name, ok: true, message: result.message || 'Uploaded.' });
      } catch (error) {
        results.push({ name: file.name, ok: false, message: errorText(error, 'Upload failed. Try again.') });
      }
    }

    setOutcomes(results);
    setBusy(false);
    if (results.some((r) => r.ok)) {
      await refreshRepositoryAfterUpload();
      await queryClient.invalidateQueries({ queryKey: monitoringKeys.all });
      onUploaded?.();
    }
  };

  return (
    <div>
      <div
        className="drop"
        tabIndex={0}
        role="button"
        aria-label="Upload documents"
        aria-busy={busy}
        style={dragging ? { borderColor: 'var(--accent)' } : undefined}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void upload(Array.from(event.dataTransfer.files ?? []));
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <svg className="i" viewBox="0 0 24 24" style={{ width: 28, height: 28 }} aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></svg>
        <b>{busy ? 'Uploading…' : 'Drop documents here or click to upload'}</b>
        PDF, JPG, PNG. Bold IDP picks the document type automatically.
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png"
          data-testid="home-upload-input"
          style={{ display: 'none' }}
          // The input sits inside the zone: keep its own click from reaching the zone and opening the picker twice.
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            void upload(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
      </div>
      {outcomes.length > 0 ? (
        <ul className="list" aria-live="polite" style={{ marginTop: 8, padding: 0, listStyle: 'none' }}>
          {outcomes.map((outcome, index) => (
            <li key={`${outcome.name}-${index}`} role={outcome.ok ? 'status' : 'alert'} className={outcome.ok ? 'up' : 'dn'}>
              <b>{outcome.name}</b>: {outcome.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
