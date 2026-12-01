/** Server contract: GET /documents/{documentId}/history */
export type HistoryCategory = 'System' | 'Workflow' | 'Review' | 'UserAction' | 'Error';

export const HISTORY_CATEGORIES: HistoryCategory[] = ['System', 'Workflow', 'Review', 'UserAction', 'Error'];

export const HISTORY_CATEGORY_LABEL: Record<HistoryCategory, string> = {
  System: 'System',
  Workflow: 'Workflow',
  Review: 'Review',
  UserAction: 'User Action',
  Error: 'Error',
};

export interface DocumentHistoryEvent {
  documentId: string;
  reviewId?: string;
  eventType: string;
  category: HistoryCategory;
  description: string;
  performedBy: string;
  timestamp: string;
  source: string;
  correlationId?: string;
  additionalMetadata?: Record<string, unknown>;
}

/** Server-side filter parameters (?category= &performedBy= &eventType= &from= &to=). */
export interface HistoryFilterState {
  category: '' | HistoryCategory;
  performedBy: string;
  eventType: string;
  from: string;
  to: string;
  search: string; // free text, applied to the already server-filtered result
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilterState = { category: '', performedBy: '', eventType: '', from: '', to: '', search: '' };
