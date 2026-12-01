import type { HighlightDescriptor } from '../services/HighlightService';

type HighlightOverlayLayerProps = {
  highlight: HighlightDescriptor | null;
};

export function HighlightOverlayLayer({ highlight }: HighlightOverlayLayerProps) {
  if (!highlight) {
    return null;
  }

  if (!highlight.available) {
    return (
      <div className="review-workspace-highlight review-workspace-highlight--unavailable" role="status" aria-live="polite">
        <strong>Highlight not available</strong>
        <span>Page {highlight.pageNumber}</span>
      </div>
    );
  }

  if (highlight.bounds) {
    const { left, top, width, height } = highlight.bounds;

    return (
      <div
        className="review-workspace-highlight review-workspace-highlight--box"
        aria-hidden="true"
        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
      />
    );
  }

  if (highlight.polygon) {
    const clipPath = highlight.polygon.map((point) => `${point.x}% ${point.y}%`).join(', ');

    return (
      <div
        className="review-workspace-highlight review-workspace-highlight--polygon"
        aria-hidden="true"
        style={{ clipPath: `polygon(${clipPath})` }}
      />
    );
  }

  return null;
}
