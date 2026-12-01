import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';
import { focusViewer, navigateToPage, type PdfViewerLike } from './DocumentNavigationService';

export function useViewerSynchronization(viewerRef: RefObject<PdfViewerLike | null>, selectedField: SelectedFieldState | null) {
  useEffect(() => {
    if (!selectedField) {
      return;
    }

    const viewer = viewerRef.current;
    const navigated = navigateToPage(viewer, selectedField.pageNumber);

    if (navigated) {
      focusViewer(viewer);
    }
  }, [selectedField, viewerRef]);
}
