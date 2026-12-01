import { AppPage } from '@/shared/components/Shell';

export function ViewerSkeleton() {
  return (
    <AppPage>
      <div className="document-viewer" aria-busy="true" aria-label="Loading document workspace">
        <div className="document-viewer__header document-viewer__header--skeleton">
          <div className="document-viewer__skeleton-copy">
            <div className="document-viewer__skeleton-line document-viewer__skeleton-line--eyebrow" />
            <div className="document-viewer__skeleton-line document-viewer__skeleton-line--title" />
            <div className="document-viewer__skeleton-line document-viewer__skeleton-line--subtitle" />
          </div>
          <div className="document-viewer__skeleton-actions">
            <div className="document-viewer__skeleton-pill" />
            <div className="document-viewer__skeleton-pill" />
            <div className="document-viewer__skeleton-pill" />
          </div>
        </div>
        <div className="document-viewer__layout">
          <div className="panel card document-viewer__surface document-viewer__surface--viewer">
            <div className="document-viewer__skeleton-panel" />
          </div>
          <div className="document-viewer__sidebar">
            <div className="panel card document-viewer__surface">
              <div className="document-viewer__skeleton-panel" />
            </div>
            <div className="panel card document-viewer__surface">
              <div className="document-viewer__skeleton-panel" />
            </div>
          </div>
        </div>
      </div>
    </AppPage>
  );
}
