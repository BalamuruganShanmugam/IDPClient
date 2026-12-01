import { CardComponent } from './syncfusion';

function SkeletonBlock({ className }: { className: string }) {
  return <div className={`review-workspace__skeleton ${className}`} aria-hidden="true" />;
}

export function WorkspaceHeaderSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid review-workspace__skeleton-grid--header">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
      </div>
    </CardComponent>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="review-workspace" aria-busy="true">
      <WorkspaceHeaderSkeleton />
      <div className="review-workspace__mobile-tabs" aria-hidden="true">
        <SkeletonBlock className="review-workspace__skeleton-tab" />
        <SkeletonBlock className="review-workspace__skeleton-tab" />
      </div>
      <div className="review-workspace__content">
        <div className="review-workspace__main-column">
          <ViewerSkeleton />
        </div>
        <div className="review-workspace__side-column">
          <ExtractionSkeleton />
          <ClassificationSkeleton />
          <LifecycleSkeleton />
          <GridSkeleton />
        </div>
      </div>
    </div>
  );
}

export function ViewerSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid review-workspace__skeleton-grid--viewer">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-panel review-workspace__skeleton-panel--viewer" />
      </div>
    </CardComponent>
  );
}

export function LifecycleSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-progress" />
      </div>
    </CardComponent>
  );
}

export function ClassificationSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-progress" />
      </div>
    </CardComponent>
  );
}

export function ExtractionSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
      </div>
    </CardComponent>
  );
}

export function GridSkeleton() {
  return (
    <CardComponent>
      <div className="review-workspace__skeleton-grid review-workspace__skeleton-grid--table">
        <SkeletonBlock className="review-workspace__skeleton-title" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
        <SkeletonBlock className="review-workspace__skeleton-line" />
      </div>
    </CardComponent>
  );
}
