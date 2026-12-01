import { Provider } from 'react-redux';
import type { PropsWithChildren } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/store';
import { LocalizationProvider } from './LocalizationProvider';
import { SessionExpiryBridge } from './SessionExpiryBridge';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <LocalizationProvider>
          <BrowserRouter>
            <SessionExpiryBridge />
            {children}
          </BrowserRouter>
        </LocalizationProvider>
      </QueryClientProvider>
    </Provider>
  );
}
