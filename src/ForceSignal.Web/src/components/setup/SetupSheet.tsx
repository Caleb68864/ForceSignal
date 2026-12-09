import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import './SetupSheet.css';

export function SetupSheet(props: { title: string; onClose: () => void; closeLabel?: string; children: ReactNode; footer?: ReactNode }): ReactElement {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const { onClose } = props;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="setup-sheet" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="setup-sheet-head">
        <button ref={closeRef} type="button" className="ghost setup-sheet-close" aria-label={props.closeLabel ?? 'Back to the board'} onClick={props.onClose}>‹</button>
        <h2>{props.title}</h2>
      </div>
      <div className="setup-sheet-body">{props.children}</div>
      {props.footer != null ? <footer className="setup-sheet-footer">{props.footer}</footer> : null}
    </div>
  );
}
