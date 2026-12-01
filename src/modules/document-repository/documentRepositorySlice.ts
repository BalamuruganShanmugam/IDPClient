import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { deleteRepositoryDocument, fetchRepositoryDocuments } from './documentRepository.service';
import type { DocumentRepositoryState, RepositoryDocument, RepositorySortKey } from './types';

const initialState: DocumentRepositoryState = {
  items: [],
  loading: false,
  error: null,
  filters: {
    searchText: '',
    status: 'All',
    documentType: 'All',
    workflowStage: 'All',
    source: 'All',
  },
  sortBy: 'receivedAtDesc',
  page: 1,
  pageSize: 6,
  dialog: { kind: 'none' },
  selection: {},
};

export const loadDocumentRepository = createAsyncThunk('documentRepository/load', async () => fetchRepositoryDocuments());
export const removeDocumentFromRepository = createAsyncThunk('documentRepository/remove', async (documentId: string) => deleteRepositoryDocument(documentId));

const documentRepositorySlice = createSlice({
  name: 'documentRepository',
  initialState,
  reducers: {
    setSearchText(state, action: PayloadAction<string>) {
      state.filters.searchText = action.payload;
      state.page = 1;
    },
    setStatusFilter(state, action: PayloadAction<DocumentRepositoryState['filters']['status']>) {
      state.filters.status = action.payload;
      state.page = 1;
    },
    setDocumentTypeFilter(state, action: PayloadAction<string>) {
      state.filters.documentType = action.payload;
      state.page = 1;
    },
    setWorkflowStageFilter(state, action: PayloadAction<DocumentRepositoryState['filters']['workflowStage']>) {
      state.filters.workflowStage = action.payload;
      state.page = 1;
    },
    setSourceFilter(state, action: PayloadAction<string>) {
      state.filters.source = action.payload as DocumentRepositoryState['filters']['source'];
      state.page = 1;
    },
    setSortBy(state, action: PayloadAction<RepositorySortKey>) {
      state.sortBy = action.payload;
      state.page = 1;
    },
    setPage(state, action: PayloadAction<number>) {
      state.page = Math.max(1, action.payload);
    },
    setPageSize(state, action: PayloadAction<number>) {
      state.pageSize = Math.max(1, action.payload);
      state.page = 1;
    },
    selectDocument(state, action: PayloadAction<string | undefined>) {
      state.selection.selectedDocumentId = action.payload;
    },
    openDeleteDialog(state, action: PayloadAction<string>) {
      state.dialog = { kind: 'delete', documentId: action.payload };
    },
    closeDialog(state) {
      state.dialog = { kind: 'none' };
    },
    clearFilters(state) {
      state.filters = initialState.filters;
      state.sortBy = initialState.sortBy;
      state.page = 1;
    },
    replaceDocuments(state, action: PayloadAction<RepositoryDocument[]>) {
      state.items = action.payload;
      if (!state.selection.selectedDocumentId && action.payload[0]) {
        state.selection.selectedDocumentId = action.payload[0].documentId;
      }
    },
  },
  extraReducers(builder) {
    builder
      .addCase(loadDocumentRepository.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadDocumentRepository.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.error = null;
        if (!state.selection.selectedDocumentId && action.payload[0]) {
          state.selection.selectedDocumentId = action.payload[0].documentId;
        }
      })
      .addCase(loadDocumentRepository.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Failed to load repository documents.';
      })
      .addCase(removeDocumentFromRepository.fulfilled, (state, action) => {
        state.items = action.payload;
        if (!action.payload.some((item) => item.documentId === state.selection.selectedDocumentId)) {
          state.selection.selectedDocumentId = action.payload[0]?.documentId;
        }
        state.dialog = { kind: 'none' };
      });
  },
});

export const {
  setSearchText,
  setStatusFilter,
  setDocumentTypeFilter,
  setWorkflowStageFilter,
  setSourceFilter,
  setSortBy,
  setPage,
  setPageSize,
  selectDocument,
  openDeleteDialog,
  closeDialog,
  clearFilters,
  replaceDocuments,
} = documentRepositorySlice.actions;

export default documentRepositorySlice.reducer;
