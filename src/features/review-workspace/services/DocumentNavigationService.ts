export type PdfViewerLike = {
  goToPage?: (pageNumber: number) => void;
  setPageNumber?: (pageNumber: number) => void;
  focus?: () => void;
  navigation?: {
    goToPage?: (pageNumber: number) => void;
  };
  pageNavigation?: {
    goToPage?: (pageNumber: number) => void;
  };
};

export function navigateToPage(viewer: PdfViewerLike | null | undefined, pageNumber: number) {
  if (!viewer || !Number.isFinite(pageNumber) || pageNumber <= 0) {
    return false;
  }

  if (viewer.navigation?.goToPage) {
    viewer.navigation.goToPage(pageNumber);
    return true;
  }

  if (viewer.pageNavigation?.goToPage) {
    viewer.pageNavigation.goToPage(pageNumber);
    return true;
  }

  if (viewer.goToPage) {
    viewer.goToPage(pageNumber);
    return true;
  }

  if (viewer.setPageNumber) {
    viewer.setPageNumber(pageNumber);
    return true;
  }

  return false;
}

export function focusViewer(viewer: PdfViewerLike | HTMLElement | null | undefined) {
  if (!viewer) {
    return false;
  }

  if ('focus' in viewer && typeof viewer.focus === 'function') {
    viewer.focus();
    return true;
  }

  return false;
}
