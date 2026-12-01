/** S-009F: SFTP sources UI is on unless VITE_BOLD_IDP_SFTP_SOURCES_ENABLED=false. */
export const SFTP_SOURCES_ENABLED = (import.meta.env.VITE_BOLD_IDP_SFTP_SOURCES_ENABLED as string | undefined) !== 'false';
