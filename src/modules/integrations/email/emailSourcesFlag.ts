/** S-009C: email sources UI is on unless VITE_BOLD_IDP_EMAIL_SOURCES_ENABLED=false. */
export const EMAIL_SOURCES_ENABLED = (import.meta.env.VITE_BOLD_IDP_EMAIL_SOURCES_ENABLED as string | undefined) !== 'false';
