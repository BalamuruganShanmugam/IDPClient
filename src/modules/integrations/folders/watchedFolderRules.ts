// S-009D client rules for a watched folder. The server checks the same rules again and also the allowed roots.

export const FILE_TYPES = ['PDF', 'JPG', 'PNG'] as const;
export type FolderFileType = (typeof FILE_TYPES)[number];
export type FolderAfterImport = 'Move' | 'Delete';

export const SETTLE_OPTIONS = [10, 30, 60, 120] as const;
export const POLL_OPTIONS = [1, 5, 15, 60] as const;
export const RETRY_OPTIONS = [1, 3, 5] as const;

export type FolderSourceDraft = {
  name: string;
  path: string;
  includeSubfolders: boolean;
  fileTypes: FolderFileType[];
  namePattern: string;
  settleSeconds: number;
  afterImport: FolderAfterImport;
  processedFolder: string;
  failedFolder: string;
  maxRetries: number;
  pollIntervalMinutes: number;
  enabled: boolean;
};

export const newFolderDraft = (): FolderSourceDraft => ({
  name: '',
  path: '',
  includeSubfolders: false,
  fileTypes: [...FILE_TYPES],
  namePattern: '',
  settleSeconds: 30,
  afterImport: 'Move',
  processedFolder: 'Processed',
  failedFolder: 'Failed',
  maxRetries: 3,
  pollIntervalMinutes: 5,
  enabled: true,
});

export const pollLabel = (minutes: number) => (minutes === 60 ? '1 hour' : minutes === 1 ? '1 minute' : `${minutes} minutes`);
export const settleLabel = (seconds: number) => (seconds >= 60 ? `${seconds / 60} minute${seconds === 60 ? '' : 's'}` : `${seconds} seconds`);
export const afterImportLabel = (draft: Pick<FolderSourceDraft, 'afterImport' | 'processedFolder'> | { afterImport: string; processedFolder?: string | null }) =>
  draft.afterImport === 'Delete' ? 'Delete the file' : `Move to ${draft.processedFolder || 'Processed'}`;

const INVALID_NAME = /[\\/:*?"<>|]/;

/** One folder name, created inside the watched folder. */
export function isFolderName(value: string) {
  const v = value.trim();
  return v.length > 0 && v.length <= 100 && v !== '.' && v !== '..' && !INVALID_NAME.test(v);
}

/** Shape only; the server decides whether the folder is allowed and exists. */
export function pathError(path: string): string | undefined {
  const v = path.trim();
  if (!v) return 'Choose the folder to watch.';
  if (v.startsWith('\\\\') || v.startsWith('//')) return 'Network shares are not supported yet. Use a folder on the Bold IDP server.';
  if (!/^[a-zA-Z]:[\\/]/.test(v) && !v.startsWith('/')) return 'Enter a full folder path, for example D:\\BoldIdpIntake\\Invoices.';
  if (v.split(/[\\/]/).includes('..')) return 'The path cannot contain "..".';
  return undefined;
}

export function validateFolderDraft(draft: FolderSourceDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.name.trim()) errors.name = 'Enter a name.';
  else if (draft.name.trim().length > 100) errors.name = 'Use 100 characters or fewer.';
  const p = pathError(draft.path);
  if (p) errors.path = p;
  if (draft.fileTypes.length === 0) errors.fileTypes = 'Choose at least one file type.';
  if (draft.namePattern.trim() && (/[\\/]/.test(draft.namePattern) || draft.namePattern.trim().length > 100)) {
    errors.namePattern = 'Use a file name pattern such as INV_*.pdf (no folders).';
  }
  const move = draft.afterImport === 'Move';
  if (move && !isFolderName(draft.processedFolder)) errors.processedFolder = 'Enter a folder name (no slashes).';
  if (!isFolderName(draft.failedFolder)) errors.failedFolder = 'Enter a folder name (no slashes).';
  else if (move && draft.failedFolder.trim().toLowerCase() === draft.processedFolder.trim().toLowerCase()) {
    errors.failedFolder = 'Use different folders for processed and failed files.';
  }
  return errors;
}

/** Body for POST/PUT /folder-sources. */
export function toFolderRequest(draft: FolderSourceDraft) {
  return {
    name: draft.name.trim(),
    path: draft.path.trim(),
    includeSubfolders: draft.includeSubfolders,
    fileTypes: FILE_TYPES.filter((t) => draft.fileTypes.includes(t)),
    namePattern: draft.namePattern.trim() || null,
    settleSeconds: draft.settleSeconds,
    afterImport: draft.afterImport,
    processedFolder: draft.afterImport === 'Move' ? draft.processedFolder.trim() : null,
    failedFolder: draft.failedFolder.trim(),
    maxRetries: draft.maxRetries,
    pollIntervalMinutes: draft.pollIntervalMinutes,
    enabled: draft.enabled,
  };
}

/** Last folder name of a path, used as a default source name. */
export function folderLeaf(path: string) {
  const parts = path.trim().split(/[\\/]/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : '';
}
