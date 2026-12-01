import { useEffect, useState } from 'react';
import type { ReviewWorkspaceExtractionFieldDto } from '../../models';

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(query);
    const updateMatches = () => setMatches(mediaQuery.matches);

    updateMatches();
    mediaQuery.addEventListener('change', updateMatches);

    return () => {
      mediaQuery.removeEventListener('change', updateMatches);
    };
  }, [query]);

  return matches;
}

export function formatConfidenceLabel(confidence: number) {
  if (confidence >= 90) {
    return 'success';
  }

  if (confidence >= 70) {
    return 'warning';
  }

  return 'danger';
}

export function formatBusinessFieldName(value: string) {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character: string) => character.toUpperCase());
}

export function formatFieldValue(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : 'Unavailable';
}

export function parseNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

export type PageSize = {
  width: number;
  height: number;
};

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

const POINTS_TO_PIXELS = 96 / 72;

export function toPixels(value: number) {
  return value * POINTS_TO_PIXELS;
}

export function toPageSize(rawSize: unknown): PageSize | null {
  if (!rawSize) {
    return null;
  }

  if (typeof rawSize === 'string') {
    const [widthValue, heightValue] = rawSize.split(',').map((value) => Number.parseFloat(value.trim()));

    if (Number.isFinite(widthValue) && Number.isFinite(heightValue)) {
      return { width: widthValue, height: heightValue };
    }

    return null;
  }

  if (typeof rawSize === 'object') {
    const record = rawSize as Record<string, unknown>;
    const width = parseNumber(record.width ?? record.Width);
    const height = parseNumber(record.height ?? record.Height);

    if (width !== null && height !== null) {
      return { width, height };
    }
  }

  return null;
}

export function getPageSize(pageData: unknown, pageNumber: number): PageSize | null {
  if (!pageData || pageNumber <= 0) {
    return null;
  }

  const record = (typeof pageData === 'string' ? safeParsePageData(pageData) : pageData) as Record<string, unknown> | null;

  if (!record) {
    return null;
  }

  const pageSizes = record.pageSizes ?? record.pageSize ?? record.pages;

  if (Array.isArray(pageSizes)) {
    const pageSizeMap = pageSizes as unknown as Record<string, unknown>;
    return toPageSize(pageSizeMap[pageNumber - 1] ?? pageSizeMap[String(pageNumber - 1)]) ?? null;
  }

  if (!pageSizes || typeof pageSizes !== 'object') {
    return null;
  }

  const pageSizeRecord = pageSizes as Record<string, unknown>;
  return toPageSize(pageSizeRecord[pageNumber] ?? pageSizeRecord[pageNumber - 1] ?? pageSizeRecord[String(pageNumber)] ?? pageSizeRecord[String(pageNumber - 1)]);
}

export function getPageBounds(field: ReviewWorkspaceExtractionFieldDto, pageSize: PageSize | null) {
  const metadata = field.locationMetadata;

  if (!metadata || !pageSize) {
    return null;
  }
 const units = 'Points';
  //const units = metadata.units ?? 'Points';
  let left = parseNumber(metadata.x ?? metadata.left);
  let top = parseNumber(metadata.y ?? metadata.top);
  let width = parseNumber(metadata.width);
  let height = parseNumber(metadata.height);

  if (metadata.type === 'Polygon' && Array.isArray(metadata.points) && metadata.points.length >= 3) {
    const xValues = metadata.points.map((point) => parseNumber(point.x)).filter((value): value is number => value !== null);
    const yValues = metadata.points.map((point) => parseNumber(point.y)).filter((value): value is number => value !== null);

    if (xValues.length === 0 || yValues.length === 0) {
      return null;
    }

    left = Math.min(...xValues);
    top = Math.min(...yValues);
    width = Math.max(...xValues) - left;
    height = Math.max(...yValues) - top;
  }

  if (left === null || top === null || width === null || height === null) {
    return null;
  }

  if (units === 'Points') {
    return {
      left: toPixels(left),
      top: toPixels(top),
      width: toPixels(width),
      height: toPixels(height),
    };
  }

  if (units === 'Pixels') {
    return { left, top, width, height };
  }

  if (units === 'Normalized') {
    return {
      left: left * pageSize.width,
      top: top * pageSize.height,
      width: width * pageSize.width,
      height: height * pageSize.height,
    };
  }

  return {
    left: (left / 100) * pageSize.width,
    top: (top / 100) * pageSize.height,
    width: (width / 100) * pageSize.width,
    height: (height / 100) * pageSize.height,
  };
}

export function safeParsePageData(pageData: string) {
  try {
    const parsed = JSON.parse(pageData) as Record<string, unknown>;
    return parsed;
  } catch {
    return null;
  }
}

export function getFieldAccentColor(fieldId: string) {
  let hash = 0;

  for (let index = 0; index < fieldId.length; index += 1) {
    hash = (hash * 31 + fieldId.charCodeAt(index)) >>> 0;
  }

  const hue = hash % 360;
  return {
    borderColor: `hsl(${hue} 72% 44%)`,
    fillColor: `hsla(${hue} 72% 44% / 0.16)`,
  };
}
