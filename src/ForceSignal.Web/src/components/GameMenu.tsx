import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { RoomCode } from './RoomCode.tsx';
import './GameMenu.css';

export type GameMenuAction = { id: string; label: string; onClick: () => void; disabled?: boolean; hint?: string | null; tone?: 'danger' | null; pressed?: boolean; keepOpen?: boolean };

export function GameMenu(props: {
  roomCode?: string | null; you?: string | null; rules?: string | null;
  actions: GameMenuAction[]; children?: ReactNode; footer?: ReactNode; onClose: () => void;
}): ReactElement {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const { onClose } = props;

  // Hand focus back to whatever opened the menu when it closes, not to the page body.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="game-menu-backdrop" onClick={(event) => { if (event.target === event.currentTarget) props.onClose(); }}>
      <div className="game-menu" role="dialog" aria-modal="true" aria-label="Game menu">
        <div className="game-menu-head">
          <h2>Game menu</h2>
          <button ref={closeRef} type="button" className="ghost" aria-label="Close menu" onClick={props.onClose}>×</button>
        </div>
        {props.roomCode ? <section aria-label="Room"><span className="label">Room</span><RoomCode code={props.roomCode} /></section> : null}
        {props.you ? <p className="menu-you">You: {props.you}</p> : null}
        {props.rules ? <p className="menu-rules">{props.rules}</p> : null}
        {props.children != null ? <section className="menu-body">{props.children}</section> : null}
        <ul className="menu-actions">
          {props.actions.map((action) => (
            <li key={action.id}>
              <button type="button" className={action.tone === 'danger' ? 'ghost menu-action danger' : 'ghost menu-action'} aria-pressed={action.pressed} disabled={action.disabled} onClick={() => {
                if (action.disabled) return;
                action.onClick();
                if (!action.keepOpen) props.onClose();
              }}>{action.label}</button>
              {action.hint ? <small className="command-blocker">{action.hint}</small> : null}
            </li>
          ))}
        </ul>
        {props.footer != null ? <footer className="menu-footer">{props.footer}</footer> : null}
      </div>
    </div>
  );
}
