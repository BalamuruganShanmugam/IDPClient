/// <reference types="vite/client" />

/**
 * Types for `import.meta.env` (Vite). Without this file `tsc` (and so `npm run build`) fails with "Property 'env' does not exist on type
 * 'ImportMeta'". It is committed on purpose: `.gitignore` ignores generated `src/**\/*.d.ts` files and makes an exception for this one.
 * Every VITE_ variable the app reads is listed; all are optional strings set in `.env` files.
 */
interface ImportMetaEnv {
  readonly VITE_BOLD_IDP_API_BASE_URL?: string;
  readonly VITE_BOLD_IDP_SERVER_URL?: string;
  readonly VITE_BOLD_IDP_USE_MOCKS?: string;
  readonly VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL?: string;
  readonly VITE_BOLD_IDP_EXPORTS_ENABLED?: string;
  readonly VITE_BOLD_IDP_API_SOURCES_ENABLED?: string;
  readonly VITE_BOLD_IDP_EMAIL_SOURCES_ENABLED?: string;
  readonly VITE_BOLD_IDP_SFTP_SOURCES_ENABLED?: string;
  readonly VITE_BOLD_IDP_WATCHED_FOLDERS_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
