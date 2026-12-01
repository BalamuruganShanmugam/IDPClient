/** S-009D: watched folders UI is on unless VITE_BOLD_IDP_WATCHED_FOLDERS_ENABLED=false. */
export const WATCHED_FOLDERS_ENABLED = (import.meta.env.VITE_BOLD_IDP_WATCHED_FOLDERS_ENABLED as string | undefined) !== 'false';
