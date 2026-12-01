import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import authReducer from '@/store/authSlice';
import tenantReducer from '@/store/tenantSlice';

vi.mock('@/services/auth.service', () => ({
  signIn: vi.fn().mockRejectedValue(new Error('Email or password is incorrect.')),
}));
vi.mock('@/app/providers/LocalizationProvider', () => ({
  useLocalization: () => ({ t: (key: string) => key, messages: new Proxy({}, { get: (_t, key) => String(key) }) }),
}));

import { LoginPage } from './LoginPage';

describe('login error feedback', () => {
  it('pre-fills the development administrator in dev builds', () => {
    const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
    render(<Provider store={store}><MemoryRouter><LoginPage /></MemoryRouter></Provider>);
    expect(screen.getByLabelText('Email')).toHaveValue('john@bold-idp.local');
    expect(screen.getByLabelText('Password')).toHaveValue('demo1234');
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('announces a failed sign-in as an alert', async () => {
    const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
    render(<Provider store={store}><MemoryRouter><LoginPage /></MemoryRouter></Provider>);
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /./ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});
