/** S-009B: export UI is off unless VITE_BOLD_IDP_EXPORTS_ENABLED=true. */
export const EXPORTS_ENABLED = (import.meta.env.VITE_BOLD_IDP_EXPORTS_ENABLED as string | undefined) !== 'false';

/** Export status is shown only for Completed documents (S-009A rule: Rejected/other never export). */
export const showsExportStatus = (documentStatus: unknown) => documentStatus === 'Completed';
