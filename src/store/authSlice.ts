import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** One role of a signed-in user. Schema-scoped roles may be limited to some schemas. */
export type RoleAssignment = {
  role: string;
  allSchemas: boolean;
  schemaIds: string[];
};

/** Schemas a permission covers (from the server). */
export type PermissionScope = {
  allSchemas: boolean;
  schemaIds: string[];
};

export type MockUser = {
  userId: string;
  userName: string;
  email: string;
  /** Primary role (highest priority of the user's roles). */
  role: string;
  tenantId: string;
  tenantName: string;
  /**
   * S-004R (WP-CS004R-04): optional review permission strings (e.g. 'Review.Read').
   * Additive only — absent means no review permissions; legacy callers are unaffected.
   * With the built-in sign-in this is the full permission list from the server.
   */
  permissions?: string[];
  /** All roles of the user, from the server. Absent for mock/demo users (use `role`). */
  roles?: string[];
  roleAssignments?: RoleAssignment[];
  /** Schema scope per permission name, from the server. Absent from older servers and mock users. */
  permissionScopes?: Record<string, PermissionScope>;
  /** TEMPORARY (S-RBAC-DEMO): the signed-in roles, kept while the test role switch shows another role. */
  testRoleOriginal?: Pick<MockUser, 'role' | 'roles' | 'permissions' | 'roleAssignments'>;
};

type AuthState = {
  status: 'anonymous' | 'authenticated';
  user: MockUser | null;
};

const initialState: AuthState = {
  status: 'anonymous',
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedUser(state, action: PayloadAction<MockUser>) {
      state.status = 'authenticated';
      state.user = action.payload;
    },
    clearAuthenticatedUser(state) {
      state.status = 'anonymous';
      state.user = null;
    },
  },
});

export const { setAuthenticatedUser, clearAuthenticatedUser } = authSlice.actions;
export default authSlice.reducer;
