import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { SidebarComponent } from '@syncfusion/ej2-react-navigations';

/** Right-hand Syncfusion sidebar closing via button (hide()), Escape and overlay click; safe to reopen repeatedly. */
export function SidebarShell({ id, label, title, onClose, toolbar, children }: {
  id: string;
  label: string;
  title: string;
  onClose: () => void;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<SidebarComponent>(null);
  const hide = useCallback(() => {
    if (ref.current) ref.current.hide();
    else onClose();
  }, [onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hide]);

  return (
    <SidebarComponent
      ref={ref}
      id={id}
      className="history-sidebar"
      position="Right"
      type="Over"
      width="450px"
      isOpen
      showBackdrop
      closeOnDocumentClick
      enableGestures={false}
      close={onClose}
    >
      <div className="history-sidebar__panel" role="complementary" aria-label={label}>
        <div className="history-sidebar__head">
          <h2>{title}</h2>
          <div className="history-sidebar__toolbar">
            {toolbar}
            <button type="button" className="secondary-button" aria-label={`Close ${title.toLowerCase()}`} onClick={hide}>Close</button>
          </div>
        </div>
        <div className="history-sidebar__body">{children}</div>
      </div>
    </SidebarComponent>
  );
}
