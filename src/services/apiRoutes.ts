const rawBaseUrl = (import.meta.env.VITE_BOLD_IDP_API_BASE_URL as string | undefined)
  ?? (import.meta.env.VITE_BOLD_IDP_SERVER_URL as string | undefined)
  ?? '';

/**
 * Empty base URL = the API is on the same origin as the web app (Docker: nginx forwards /api to the server).
 * It does NOT mean "no server": mock data is used only when VITE_BOLD_IDP_USE_MOCKS=true (demos without a server).
 */
export const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');

const USE_MOCK_DATA = String(import.meta.env.VITE_BOLD_IDP_USE_MOCKS ?? '').trim().toLowerCase() === 'true';
export const API_VERSION_PREFIX = '/api/v1';

export const API_ENDPOINTS = {
  auth: {
    login: `${API_VERSION_PREFIX}/auth/login`,
    logout: `${API_VERSION_PREFIX}/auth/logout`,
    session: `${API_VERSION_PREFIX}/auth/session`,
    forgotPassword: `${API_VERSION_PREFIX}/auth/forgot-password`,
    resetPassword: `${API_VERSION_PREFIX}/auth/reset-password`,
    inspectInvitation: `${API_VERSION_PREFIX}/auth/invitations/inspect`,
    acceptInvitation: `${API_VERSION_PREFIX}/auth/invitations/accept`,
    inspectPasswordReset: `${API_VERSION_PREFIX}/auth/password-reset/inspect`,
  },
  tenant: {
    current: `${API_VERSION_PREFIX}/tenants/current`,
    byId: (tenantId: string) => `${API_VERSION_PREFIX}/tenants/${tenantId}`,
    dashboard: `${API_VERSION_PREFIX}/tenants/dashboard`,
  },
  documents: {
    list: `${API_VERSION_PREFIX}/documents`,
    upload: `${API_VERSION_PREFIX}/documents/upload`,
    detail: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}`,
    history: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/history`,
    workspace: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/workspace`,
    reviewWorkspace: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review-workspace`,
    status: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/status`,
    classification: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/classification`,
    extraction: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/extraction`,
    classificationOverride: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/classification/override`,
    repository: `${API_VERSION_PREFIX}/documents/repository`,
    recent: `${API_VERSION_PREFIX}/documents/recent`,
    complete: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/complete`,
    requestReview: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/request-review`,
    reprocess: `${API_VERSION_PREFIX}/documents/reprocess`,
    reprocessCandidates: (scope: string) => `${API_VERSION_PREFIX}/documents/reprocess/candidates?scope=${encodeURIComponent(scope)}`,
  },
  processing: {
    ocr: `${API_VERSION_PREFIX}/processing/ocr`,
    extraction: `${API_VERSION_PREFIX}/processing/extraction`,
    classification: `${API_VERSION_PREFIX}/processing/classification`,
    stages: `${API_VERSION_PREFIX}/processing/stages`,
    jobProgress: (jobId: string) => `${API_VERSION_PREFIX}/processing/jobs/${jobId}/progress`,
  },
  review: {
    queue: `${API_VERSION_PREFIX}/review/queue`,
    workbench: `${API_VERSION_PREFIX}/review/workbench`,
    approvals: `${API_VERSION_PREFIX}/review/approvals`,
    validation: `${API_VERSION_PREFIX}/review/validation`,
    document: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review`,
    save: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/save`,
    approve: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/approve`,
    reject: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/reject`,
    fields: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/fields`,
  },
  exports: {
    list: `${API_VERSION_PREFIX}/exports`,
    monitoring: `${API_VERSION_PREFIX}/exports/monitoring`,
    detail: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}`,
    history: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/history`,
    attempts: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/attempts`,
    retry: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/retry`,
    documentStatus: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/export-status`,
  },
  // S-009C email sources (Microsoft 365 and Gmail intake).
  emailSources: {
    list: `${API_VERSION_PREFIX}/email-sources`,
    detail: (sourceId: string) => `${API_VERSION_PREFIX}/email-sources/${sourceId}`,
    pause: (sourceId: string) => `${API_VERSION_PREFIX}/email-sources/${sourceId}/pause`,
    resume: (sourceId: string) => `${API_VERSION_PREFIX}/email-sources/${sourceId}/resume`,
    pollNow: (sourceId: string) => `${API_VERSION_PREFIX}/email-sources/${sourceId}/poll-now`,
    reconnect: (sourceId: string) => `${API_VERSION_PREFIX}/email-sources/${sourceId}/reconnect`,
    test: `${API_VERSION_PREFIX}/email-sources/test`,
    folders: `${API_VERSION_PREFIX}/email-sources/folders`,
    activity: `${API_VERSION_PREFIX}/email-sources/activity`,
    settings: `${API_VERSION_PREFIX}/email-sources/settings`,
    signInStart: (provider: string) => `${API_VERSION_PREFIX}/email-sources/oauth/${provider}/start`,
    signInResult: `${API_VERSION_PREFIX}/email-sources/oauth/result`,
  },
  folderSources: {
    list: `${API_VERSION_PREFIX}/folder-sources`,
    detail: (sourceId: string) => `${API_VERSION_PREFIX}/folder-sources/${sourceId}`,
    pause: (sourceId: string) => `${API_VERSION_PREFIX}/folder-sources/${sourceId}/pause`,
    resume: (sourceId: string) => `${API_VERSION_PREFIX}/folder-sources/${sourceId}/resume`,
    checkAgain: (sourceId: string) => `${API_VERSION_PREFIX}/folder-sources/${sourceId}/check-again`,
    test: `${API_VERSION_PREFIX}/folder-sources/test`,
    browse: `${API_VERSION_PREFIX}/folder-sources/browse`,
    settings: `${API_VERSION_PREFIX}/folder-sources/settings`,
  },
  sftpSources: {
    list: `${API_VERSION_PREFIX}/sftp-sources`,
    detail: (sourceId: string) => `${API_VERSION_PREFIX}/sftp-sources/${sourceId}`,
    pause: (sourceId: string) => `${API_VERSION_PREFIX}/sftp-sources/${sourceId}/pause`,
    resume: (sourceId: string) => `${API_VERSION_PREFIX}/sftp-sources/${sourceId}/resume`,
    pollNow: (sourceId: string) => `${API_VERSION_PREFIX}/sftp-sources/${sourceId}/poll-now`,
    test: `${API_VERSION_PREFIX}/sftp-sources/test`,
    settings: `${API_VERSION_PREFIX}/sftp-sources/settings`,
  },
  sourceActivity: `${API_VERSION_PREFIX}/source-activity`,
  apiSources: {
    list: `${API_VERSION_PREFIX}/api-sources`,
    settings: `${API_VERSION_PREFIX}/api-sources/settings`,
    detail: (sourceId: string) => `${API_VERSION_PREFIX}/api-sources/${sourceId}`,
    requests: (sourceId: string) => `${API_VERSION_PREFIX}/api-sources/${sourceId}/requests`,
    action: (
      sourceId: string,
      action: 'signing/enable' | 'signing/disable' | 'api-key/regenerate' | 'api-key/revoke-previous' | 'hmac-secret/regenerate' | 'hmac-secret/revoke-previous' | 'enable' | 'disable',
    ) => `${API_VERSION_PREFIX}/api-sources/${sourceId}/${action}`,
  },
  analytics: {
    summary: `${API_VERSION_PREFIX}/analytics/summary`,
    timeseries: `${API_VERSION_PREFIX}/analytics/timeseries`,
    corrections: `${API_VERSION_PREFIX}/analytics/corrections`,
    sources: `${API_VERSION_PREFIX}/analytics/sources`,
  },
  monitor: {
    pipeline: `${API_VERSION_PREFIX}/monitor/pipeline`,
    overview: `${API_VERSION_PREFIX}/monitor/overview`,
    errors: `${API_VERSION_PREFIX}/monitor/errors`,
  },
  admin: {
    summary: `${API_VERSION_PREFIX}/admin/summary`,
    health: `${API_VERSION_PREFIX}/admin/health`,
    users: `${API_VERSION_PREFIX}/admin/users`,
    user: (userId: string) => `${API_VERSION_PREFIX}/admin/users/${userId}`,
    userAction: (userId: string, action: 'disable' | 'enable' | 'resend-invitation' | 'invitation-link' | 'reset-password' | 'password-reset-link') => `${API_VERSION_PREFIX}/admin/users/${userId}/${action}`,
    userSchemaOptions: `${API_VERSION_PREFIX}/admin/users/schema-options`,
    auditLogs: `${API_VERSION_PREFIX}/admin/audit-logs`,
  },
  ai: {
    settings: `${API_VERSION_PREFIX}/ai/settings`,
    test: `${API_VERSION_PREFIX}/ai/settings/test`,
    models: `${API_VERSION_PREFIX}/ai/settings/models`,
    usage: `${API_VERSION_PREFIX}/ai/usage`,
  },
} as const;

/** True when data comes from the Bold IDP server (the normal case); false only in explicit mock mode. */
export function isExternalApiConfigured() {
  return !USE_MOCK_DATA;
}

export function buildApiUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL.length > 0 ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}