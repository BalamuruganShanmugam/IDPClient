// S-009F client rules for an SFTP source. The server checks the same rules again.

export const SFTP_FILE_TYPES = ['PDF', 'JPG', 'PNG'] as const;
export const SFTP_POLL_OPTIONS = [1, 5, 15, 30, 60] as const;
export const SFTP_KEY_EXTENSIONS = ['.pem', '.key', '.ppk'] as const;
export const SFTP_MAX_KEY_BYTES = 16 * 1024;

export type SftpAuthMethod = 'Password' | 'PrivateKey' | 'PasswordAndKey';
export type SftpAfterImport = 'Move' | 'Delete' | 'Leave';

export const AUTH_METHOD_LABELS: Record<SftpAuthMethod, string> = {
  Password: 'Password',
  PrivateKey: 'SSH private key',
  PasswordAndKey: 'Password + SSH private key',
};

export const AFTER_IMPORT_LABELS: Record<SftpAfterImport, string> = {
  Move: 'Move to processed folder',
  Delete: 'Delete the file',
  Leave: 'Leave the file and track it',
};

/**
 * Form state. Secret fields are only sent when typed; `undefined` means "keep the saved value".
 * `privateKey` holds the key file text read in the browser.
 */
export type SftpSourceDraft = {
  name: string;
  description: string;
  host: string;
  port: string;
  username: string;
  authMethod: SftpAuthMethod;
  password?: string;
  privateKey?: string;
  privateKeyFileName?: string;
  passphrase?: string;
  hostKeyFingerprint: string;
  sourceFolder: string;
  includeSubfolders: boolean;
  afterImport: SftpAfterImport;
  processedFolder: string;
  failedFolder: string;
  pollIntervalMinutes: number;
  enabled: boolean;
};

/** What the saved source already holds; used to decide whether a secret field is required. */
export type SavedSecrets = { hasPassword: boolean; hasPrivateKey: boolean };

export const NO_SAVED_SECRETS: SavedSecrets = { hasPassword: false, hasPrivateKey: false };

export const newSftpDraft = (): SftpSourceDraft => ({
  name: '',
  description: '',
  host: '',
  port: '22',
  username: '',
  authMethod: 'Password',
  hostKeyFingerprint: '',
  sourceFolder: '/incoming',
  includeSubfolders: false,
  afterImport: 'Move',
  processedFolder: '/processed',
  failedFolder: '/failed',
  pollIntervalMinutes: 5,
  enabled: false,
});

export const usesPassword = (method: SftpAuthMethod) => method === 'Password' || method === 'PasswordAndKey';
export const usesKey = (method: SftpAuthMethod) => method === 'PrivateKey' || method === 'PasswordAndKey';

export const sftpPollLabel = (minutes: number) => (minutes === 60 ? '1 hour' : minutes === 1 ? '1 minute' : `${minutes} minutes`);

export const sftpAfterImportLabel = (source: { afterImport: string; processedFolder?: string | null }) =>
  source.afterImport === 'Move' ? `Move to ${source.processedFolder || '/processed'}` : AFTER_IMPORT_LABELS[source.afterImport as SftpAfterImport] ?? source.afterImport;

const HOSTNAME = /^(?=.{1,253}$)(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.(?!-)[A-Za-z0-9-]{1,63}(?<!-))*\.?$/;
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^\[?[0-9A-Fa-f:.]+\]?$/;

export function hostError(host: string): string | undefined {
  const v = host.trim();
  if (!v) return 'Enter the SFTP server host name.';
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) return 'Enter the host name only, without sftp://.';
  if (v.length > 253) return 'Use 253 characters or fewer.';
  if (IPV4.test(v) || HOSTNAME.test(v)) return undefined;
  if (v.includes(':') && IPV6.test(v)) return undefined;
  return 'Enter a valid host name or IP address, for example sftp.company.com.';
}

export function portError(port: string): string | undefined {
  const v = port.trim();
  if (!/^\d{1,5}$/.test(v)) return 'Enter a port number between 1 and 65535.';
  const n = Number(v);
  return n >= 1 && n <= 65535 ? undefined : 'Enter a port number between 1 and 65535.';
}

/** Normalised remote folder: trimmed, trailing slashes removed (root stays "/"). */
export function normaliseRemotePath(path: string) {
  const v = path.trim().replace(/\\/g, '/');
  return v.length > 1 ? v.replace(/\/+$/, '') : v;
}

export function remotePathError(path: string, required: boolean): string | undefined {
  const v = normaliseRemotePath(path);
  if (!v) return required ? 'Enter a folder path, for example /incoming.' : undefined;
  if (!v.startsWith('/')) return 'Start the path with /, for example /incoming.';
  if (v.split('/').includes('..')) return 'The path cannot contain "..".';
  if (v.length > 1024) return 'Use 1024 characters or fewer.';
  return undefined;
}

/** SHA256:<base64> (43 chars, no padding) or legacy MD5 aa:bb:…:ff. Empty is allowed (host key not verified). */
export function fingerprintError(value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (/^SHA256:[A-Za-z0-9+/]{43}=?$/.test(v)) return undefined;
  if (/^(MD5:)?([0-9a-f]{2}:){15}[0-9a-f]{2}$/i.test(v)) return undefined;
  return 'Use the SHA256:… form shown by Test connection or by ssh-keygen -l.';
}

export function keyFileError(file: { name: string; size: number }): string | undefined {
  if (file.size > SFTP_MAX_KEY_BYTES) return 'The key file is larger than 16 KB. Choose a private key file.';
  const lower = file.name.toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  if (ext && !SFTP_KEY_EXTENSIONS.includes(ext as (typeof SFTP_KEY_EXTENSIONS)[number])) return 'Use a .pem, .key or .ppk file, or an OpenSSH key file with no extension.';
  return undefined;
}

export function validateSftpDraft(draft: SftpSourceDraft, saved: SavedSecrets = NO_SAVED_SECRETS): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = draft.name.trim();
  if (name.length < 3) errors.name = 'Enter a name of at least 3 characters.';
  else if (name.length > 100) errors.name = 'Use 100 characters or fewer.';
  if (draft.description.trim().length > 500) errors.description = 'Use 500 characters or fewer.';

  const h = hostError(draft.host);
  if (h) errors.host = h;
  const p = portError(draft.port);
  if (p) errors.port = p;
  const user = draft.username.trim();
  if (!user) errors.username = 'Enter the user name.';
  else if (user.length > 128) errors.username = 'Use 128 characters or fewer.';

  if (usesPassword(draft.authMethod) && !draft.password && !saved.hasPassword) errors.password = 'Enter the password.';
  if (usesKey(draft.authMethod) && !draft.privateKey && !saved.hasPrivateKey) errors.privateKey = 'Choose the private key file.';

  const f = fingerprintError(draft.hostKeyFingerprint);
  if (f) errors.hostKeyFingerprint = f;

  const src = remotePathError(draft.sourceFolder, true);
  if (src) errors.sourceFolder = src;
  const move = draft.afterImport === 'Move';
  const processed = move ? remotePathError(draft.processedFolder, true) : undefined;
  if (processed) errors.processedFolder = processed;
  const failed = remotePathError(draft.failedFolder, false);
  if (failed) errors.failedFolder = failed;

  const s = normaliseRemotePath(draft.sourceFolder).toLowerCase();
  const pr = normaliseRemotePath(draft.processedFolder).toLowerCase();
  const fa = normaliseRemotePath(draft.failedFolder).toLowerCase();
  if (!errors.processedFolder && move && pr === s) errors.processedFolder = 'Use a folder different from the source folder.';
  if (!errors.failedFolder && fa) {
    if (fa === s) errors.failedFolder = 'Use a folder different from the source folder.';
    else if (move && fa === pr) errors.failedFolder = 'Use different folders for processed and failed files.';
  }
  if (!SFTP_POLL_OPTIONS.includes(draft.pollIntervalMinutes as (typeof SFTP_POLL_OPTIONS)[number])) errors.pollIntervalMinutes = 'Choose a polling interval.';
  return errors;
}

/** Connection fields that a passing test covers; any change needs a new test before starting. */
export const connectionSignature = (draft: SftpSourceDraft) =>
  JSON.stringify([draft.host.trim().toLowerCase(), draft.port.trim(), draft.username.trim(), draft.authMethod, draft.password ?? '', draft.privateKey ?? '',
    draft.passphrase ?? '', draft.hostKeyFingerprint.trim(), normaliseRemotePath(draft.sourceFolder), draft.afterImport,
    normaliseRemotePath(draft.processedFolder), normaliseRemotePath(draft.failedFolder)]);

/** Body for POST/PUT /sftp-sources and POST /sftp-sources/test. Secrets are omitted unless typed. */
export function toSftpRequest(draft: SftpSourceDraft, id?: string) {
  const withPassword = usesPassword(draft.authMethod);
  const withKey = usesKey(draft.authMethod);
  return {
    ...(id ? { id } : {}),
    name: draft.name.trim(),
    description: draft.description.trim() || null,
    host: draft.host.trim(),
    port: Number(draft.port.trim()),
    username: draft.username.trim(),
    authMethod: draft.authMethod,
    password: withPassword && draft.password ? draft.password : null,
    privateKey: withKey && draft.privateKey ? draft.privateKey : null,
    privateKeyPassphrase: withKey && draft.passphrase ? draft.passphrase : null,
    hostKeyFingerprint: draft.hostKeyFingerprint.trim() || null,
    sourceFolder: normaliseRemotePath(draft.sourceFolder),
    includeSubfolders: draft.includeSubfolders,
    afterImport: draft.afterImport,
    processedFolder: draft.afterImport === 'Move' ? normaliseRemotePath(draft.processedFolder) : null,
    failedFolder: normaliseRemotePath(draft.failedFolder) || null,
    pollIntervalMinutes: draft.pollIntervalMinutes,
    enabled: draft.enabled,
  };
}
