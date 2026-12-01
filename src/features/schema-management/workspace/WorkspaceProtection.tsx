import { useEffect, useState } from 'react';

export function useWorkspaceProtection(dirty: boolean) {
  const [promptOpen, setPromptOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'route' | 'browser' | 'exit' | 'tab' | null>(null);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  function requestLeave(action: 'route' | 'browser' | 'exit' | 'tab') {
    if (!dirty) return true;
    setPendingAction(action);
    setPromptOpen(true);
    return false;
  }

  function stay() {
    setPromptOpen(false);
    setPendingAction(null);
  }

  function leave() {
    setPromptOpen(false);
    setPendingAction(null);
  }

  return { promptOpen, pendingAction, requestLeave, stay, leave };
}
