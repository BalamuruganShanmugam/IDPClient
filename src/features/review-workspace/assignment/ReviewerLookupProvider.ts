// S-004R reviewer lookup abstraction (WP-CS004R-10). Architecture Lock §9 approved strategy.
// Assignment behavior is NEVER hard-coded against a concrete provider: the page/queue
// depend on this interface only. Phase 2 swaps the registered provider (Reviewer Directory
// API, backlog S-004R-DEP-001) without touching assignment screens (Implementation Guidance).

export type ReviewerOption = {
  id: string;
  displayName: string;
  email?: string;
  isActive?: boolean;
};

export interface ReviewerLookupProvider {
  /** Provider availability drives the picker UI (Phase 1: false -> picker hidden/disabled). */
  isAvailable(): boolean;
  /** Search reviewers by text. Phase 1 returns only the caller (self). */
  search(text?: string): Promise<ReviewerOption[]>;
}

/**
 * Phase 1 fallback (approved): "Assign To Me" only.
 * Uses the caller's own guid (auth sub). No server reviewer directory exists yet
 * (S-004R-DEP-001); reassignment to other reviewers is disabled at the UI layer.
 */
export class SelfReviewerProvider implements ReviewerLookupProvider {
  constructor(
    private readonly self: { id: string; displayName: string },
  ) {}

  isAvailable(): boolean {
    // Available for SELF assignment only — never for picking another reviewer.
    return false;
  }

  async search(text?: string): Promise<ReviewerOption[]> {
    const match = !text || this.self.displayName.toLowerCase().includes(text.toLowerCase());
    return match ? [{ id: this.self.id, displayName: this.self.displayName, isActive: true }] : [];
  }
}