import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

type SettingsState = {
  locale: 'en';
  mockMode: boolean;
};

const initialState: SettingsState = {
  locale: 'en',
  mockMode: true,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setMockMode(state, action: PayloadAction<boolean>) {
      state.mockMode = action.payload;
    },
  },
});

export const { setMockMode } = settingsSlice.actions;
export default settingsSlice.reducer;
