import type { ReviewWorkspaceLocationMetadataDto } from '../models';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';

export type HighlightDescriptor = {
  fieldId: string;
  pageNumber: number;
  available: boolean;
  message: string;
  bounds?: { left: number; top: number; width: number; height: number };
  polygon?: Array<{ x: number; y: number }>;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export type HighlightUnit = 'points' | 'normalized' | 'percent';

/**
 * S-004R (Lock §8): the server reports viewer coordinateUnit ('points'|'normalized');
 * the overlay expects normalized 0..1 coordinates. Legacy callers pass no unit and
 * get the legacy passthrough behavior (no scaling).
 */
export function scaleBoundsToNormalized(
  bounds: { left: number; top: number; width: number; height: number },
  unit: HighlightUnit,
  pageSize?: { width: number; height: number },
): { left: number; top: number; width: number; height: number } {
  if (unit === 'normalized') {
    return bounds;
  }
  if (unit === 'points' && pageSize && isFiniteNumber(pageSize.width) && isFiniteNumber(pageSize.height) && pageSize.width > 0 && pageSize.height > 0) {
    return {
      left: bounds.left / pageSize.width,
      top: bounds.top / pageSize.height,
      width: bounds.width / pageSize.width,
      height: bounds.height / pageSize.height,
    };
  }
  if (unit === 'percent') {
    return {
      left: bounds.left / 100,
      top: bounds.top / 100,
      width: bounds.width / 100,
      height: bounds.height / 100,
    };
  }
  // Unknown or 'points' without page size: fall back to raw values (legacy behavior).
  return bounds;
}

function normalizeBounds(metadata: ReviewWorkspaceLocationMetadataDto) {
  if (isFiniteNumber(metadata.left) && isFiniteNumber(metadata.top) && isFiniteNumber(metadata.width) && isFiniteNumber(metadata.height)) {
    return { left: metadata.left, top: metadata.top, width: metadata.width, height: metadata.height };
  }

  return null;
}

export function buildHighlightDescriptor(selectedField: SelectedFieldState | null): HighlightDescriptor | null {
  if (!selectedField) {
    return null;
  }

  const metadata = selectedField.locationMetadata;

  if (!metadata) {
    return {
      fieldId: selectedField.fieldId,
      pageNumber: selectedField.pageNumber,
      available: false,
      message: 'Highlight not available',
    };
  }

  const type = metadata.type ?? 'BoundingBox';

  if (type === 'Polygon' && Array.isArray(metadata.points) && metadata.points.length >= 3) {
    return {
      fieldId: selectedField.fieldId,
      pageNumber: metadata.pageNumber ?? selectedField.pageNumber,
      available: true,
      message: 'Highlight available',
      polygon: metadata.points.filter((point) => isFiniteNumber(point.x) && isFiniteNumber(point.y)),
    };
  }

  const bounds = normalizeBounds(metadata);

  if (bounds) {
    return {
      fieldId: selectedField.fieldId,
      pageNumber: metadata.pageNumber ?? selectedField.pageNumber,
      available: true,
      message: 'Highlight available',
      bounds,
    };
  }

  return {
    fieldId: selectedField.fieldId,
    pageNumber: metadata.pageNumber ?? selectedField.pageNumber,
    available: false,
    message: 'Highlight not available',
  };
}

export function getHighlightTone(confidence: number) {
  if (confidence >= 90) {
    return 'success';
  }

  if (confidence >= 70) {
    return 'warning';
  }

  return 'danger';
}
