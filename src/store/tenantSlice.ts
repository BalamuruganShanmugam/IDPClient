import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type MockTenant = {
  tenantId: string;
  tenantName: string;
};

type TenantState = {
  activeTenant: MockTenant | null;
};

const initialState: TenantState = {
  activeTenant: null,
};

const tenantSlice = createSlice({
  name: 'tenant',
  initialState,
  reducers: {
    setActiveTenant(state, action: PayloadAction<MockTenant>) {
      state.activeTenant = action.payload;
    },
    clearActiveTenant(state) {
      state.activeTenant = null;
    },
  },
});

export const { setActiveTenant, clearActiveTenant } = tenantSlice.actions;
export default tenantSlice.reducer;
