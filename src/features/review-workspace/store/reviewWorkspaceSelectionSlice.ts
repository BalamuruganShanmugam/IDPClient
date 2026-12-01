import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ReviewWorkspaceExtractionFieldDto, ReviewWorkspaceLocationMetadataDto, ReviewWorkspaceFieldValidationStatus } from '../models';

export type SelectedFieldState = {
  fieldId: string;
  fieldName: string;
  fieldValue: string;
  confidence: number;
  pageNumber: number;
  validationStatus: ReviewWorkspaceFieldValidationStatus;
  source?: string;
  boundingBoxReference?: string;
  locationMetadata?: ReviewWorkspaceLocationMetadataDto | null;
};

type ReviewWorkspaceSelectionState = {
  selectedField: SelectedFieldState | null;
};

const initialState: ReviewWorkspaceSelectionState = {
  selectedField: null,
};

const reviewWorkspaceSelectionSlice = createSlice({
  name: 'reviewWorkspaceSelection',
  initialState,
  reducers: {
    setSelectedField(state, action: PayloadAction<SelectedFieldState>) {
      state.selectedField = action.payload;
    },
    clearSelectedField(state) {
      state.selectedField = null;
    },
    maintainSelectedField(state, action: PayloadAction<ReviewWorkspaceExtractionFieldDto[]>) {
      if (!state.selectedField) {
        state.selectedField = action.payload[0]
          ? {
              fieldId: `${action.payload[0].fieldName}-${action.payload[0].pageNumber}-${action.payload[0].source ?? 'field'}`,
              fieldName: action.payload[0].fieldName,
              fieldValue: action.payload[0].fieldValue,
              confidence: action.payload[0].confidence,
              pageNumber: action.payload[0].pageNumber,
              validationStatus: action.payload[0].validationStatus,
              source: action.payload[0].source,
              boundingBoxReference: action.payload[0].boundingBoxReference,
              locationMetadata: action.payload[0].locationMetadata ?? null,
            }
          : null;
        return;
      }

      const matchedField = action.payload.find((field) => `${field.fieldName}-${field.pageNumber}-${field.source ?? 'field'}` === state.selectedField?.fieldId);

      if (!matchedField) {
        state.selectedField = action.payload[0]
          ? {
              fieldId: `${action.payload[0].fieldName}-${action.payload[0].pageNumber}-${action.payload[0].source ?? 'field'}`,
              fieldName: action.payload[0].fieldName,
              fieldValue: action.payload[0].fieldValue,
              confidence: action.payload[0].confidence,
              pageNumber: action.payload[0].pageNumber,
              validationStatus: action.payload[0].validationStatus,
              source: action.payload[0].source,
              boundingBoxReference: action.payload[0].boundingBoxReference,
              locationMetadata: action.payload[0].locationMetadata ?? null,
            }
          : null;
        return;
      }

      state.selectedField = {
        fieldId: `${matchedField.fieldName}-${matchedField.pageNumber}-${matchedField.source ?? 'field'}`,
        fieldName: matchedField.fieldName,
        fieldValue: matchedField.fieldValue,
        confidence: matchedField.confidence,
        pageNumber: matchedField.pageNumber,
        validationStatus: matchedField.validationStatus,
        source: matchedField.source,
        boundingBoxReference: matchedField.boundingBoxReference,
        locationMetadata: matchedField.locationMetadata ?? null,
      };
    },
  },
});

export const { setSelectedField, clearSelectedField, maintainSelectedField } = reviewWorkspaceSelectionSlice.actions;
export default reviewWorkspaceSelectionSlice.reducer;
