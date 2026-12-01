import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import tenantReducer from './tenantSlice';
import settingsReducer from './settingsSlice';
import notificationReducer from './notificationSlice';
import reviewWorkspaceSelectionReducer from '@/features/review-workspace/store/reviewWorkspaceSelectionSlice';
import { reviewSessionReducer } from '@/features/review-workspace/store/reviewSessionSlice';
import documentRepositoryReducer from '@/modules/document-repository/documentRepositorySlice';
import processingStatusReducer from '@/modules/processing-status/processingStatusSlice';
import { restoreMockSession } from '@/services/auth.service';

// A browser refresh must not sign the user out: rebuild auth and tenant from the saved session before the first render.
const restored = typeof window === 'undefined' ? null : restoreMockSession();
const preloadedState = restored
  ? {
      auth: { status: 'authenticated' as const, user: restored.user },
      tenant: { activeTenant: restored.tenant },
    }
  : undefined;

export const store = configureStore({
  preloadedState,
  reducer: {
    auth: authReducer,
    tenant: tenantReducer,
    settings: settingsReducer,
    notifications: notificationReducer,
    reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    reviewSession: reviewSessionReducer,
    documentRepository: documentRepositoryReducer,
    processingStatus: processingStatusReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
