import type { PropsWithChildren } from 'react';
import { createContext, useContext, useMemo } from 'react';
import { en } from '@/shared/localization/en';

type LocalizationContextValue = {
  t: (key: keyof typeof en) => string;
};

const LocalizationContext = createContext<LocalizationContextValue | null>(null);

export function LocalizationProvider({ children }: PropsWithChildren) {
  const value = useMemo<LocalizationContextValue>(
    () => ({
      t: (key) => en[key] ?? String(key),
    }),
    [],
  );

  return <LocalizationContext.Provider value={value}>{children}</LocalizationContext.Provider>;
}

export function useLocalization() {
  const context = useContext(LocalizationContext);
  if (!context) {
    throw new Error('LocalizationProvider is missing');
  }

  return context;
}
