import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProcessingStatusRecord } from './types';
import { getProcessingStatus } from './processingStatus.service';

export type ProcessingStatusState = {
  selectedDocumentId: string | null;
  record: ProcessingStatusRecord | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastLoadedAt: string | null;
};

const initialState: ProcessingStatusState = {
  selectedDocumentId: null,
  record: null,
  loading: false,
  refreshing: false,
  error: null,
  lastLoadedAt: null,
};

export const loadProcessingStatus = createAsyncThunk<ProcessingStatusRecord, string>(
  'processingStatus/loadProcessingStatus',
  async (documentId) => getProcessingStatus(documentId),
);

const processingStatusSlice = createSlice({
  name: 'processingStatus',
  initialState,
  reducers: {
    clearProcessingStatus(state) {
      state.selectedDocumentId = null;
      state.record = null;
      state.loading = false;
      state.refreshing = false;
      state.error = null;
      state.lastLoadedAt = null;
    },
    setSelectedProcessingDocumentId(state, action: PayloadAction<string>) {
      state.selectedDocumentId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadProcessingStatus.pending, (state, action) => {
        state.selectedDocumentId = action.meta.arg;
        state.error = null;
        state.loading = state.record === null;
        state.refreshing = state.record !== null;
      })
      .addCase(loadProcessingStatus.fulfilled, (state, action) => {
        state.record = action.payload;
        state.selectedDocumentId = action.payload.documentId;
        state.loading = false;
        state.refreshing = false;
        state.error = null;
        state.lastLoadedAt = new Date().toISOString();
      })
      .addCase(loadProcessingStatus.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.error = action.error.message ?? 'Unable to load processing status';
      });
  },
});

export const { clearProcessingStatus, setSelectedProcessingDocumentId } = processingStatusSlice.actions;
export default processingStatusSlice.reducer;
