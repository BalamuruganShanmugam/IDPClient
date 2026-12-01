import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type NotificationItem = {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
};

type NotificationState = {
  items: NotificationItem[];
};

const initialState: NotificationState = {
  items: [],
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    pushNotification(state, action: PayloadAction<NotificationItem>) {
      state.items.unshift(action.payload);
    },
    clearNotifications(state) {
      state.items = [];
    },
  },
});

export const { pushNotification, clearNotifications } = notificationSlice.actions;
export default notificationSlice.reducer;
