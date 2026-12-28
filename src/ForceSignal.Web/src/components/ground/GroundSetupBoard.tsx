import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import './GroundSetupBoard.css';

export type BoardCard = {
  id: string;
  title: string;
  state: string;
  tone?: 'ready' | 'attention' | 'idle';
  detail?: ReactNode;
  openLabel?: string;
  onOpen?: () => void;
};
export type BoardSheet = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** A menu or help overlay is over the sheet: keep its state, hide it from the page and ignore Escape. */
  covered?: boolean;
};

export function GroundSetupBoard(props: {
  title: string;
  lead?: string;
  cards: BoardCard[];
  sheet: BoardSheet | null;
  children?: ReactNode;
}): ReactElement {
  const backRef = useRef<HTMLButtonElement | null>(null);
  const onClose = props.sheet?.onClose;

  const sheetOpen = props.sheet !== null;
  // Focus the Back button when a sheet opens, not on every render of an open sheet: typing in a
  // sheet input re-renders it, and focus must stay in the input.
  useEffect(() => {
    if (sheetOpen) backRef.current?.focus();
  }, [sheetOpen]);

  const covered = props.sheet?.covered === true;
  // When the menu over the sheet closes, focus belongs back in the sheet. The menu hands it back to
  // the control that opened it; where that control cannot take focus (some phones do not focus a
  // tapped button) focus would be left on the page behind, so the Back button takes it.
  const wasCovered = useRef(false);
  useEffect(() => {
    if (wasCovered.current && !covered) {
      const active = document.activeElement;
      if (!active || active === document.body) backRef.current?.focus();
    }
    wasCovered.current = covered;
  }, [covered]);

  useEffect(() => {
    if (!props.sheet || covered) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [props.sheet, covered, onClose]);

  if (props.sheet) {
    return (
      <section
        className="ground-sheet"
        role="dialog"
        aria-modal={covered ? undefined : 'true'}
        aria-hidden={covered ? 'true' : undefined}
        inert={covered}
        aria-label={props.sheet.title}
      >
        <header className="ground-sheet-head">
          <button ref={backRef} type="button" aria-label="Back to the board" onClick={props.sheet.onClose}>
            Back to the board
          </button>
          <h2>{props.sheet.title}</h2>
        </header>
        {props.sheet.children}
      </section>
    );
  }

  return (
    <section className="ground-board" aria-label={props.title}>
      <h2>{props.title}</h2>
      {props.lead != null ? <p className="constraint-line">{props.lead}</p> : null}
      {props.cards.map((card) => (
        <section key={card.id} className={`ground-card tone-${card.tone ?? 'idle'}`} aria-label={card.title}>
          <div className="ground-card-copy">
            <h3>{card.title}</h3>
            <p className="ground-card-state">
              <span aria-hidden="true">{card.tone === 'attention' ? '! ' : ''}</span>
              {card.state}
            </p>
            {card.detail != null ? <div className="ground-card-detail">{card.detail}</div> : null}
          </div>
          {card.onOpen ? (
            <button
              type="button"
              className="ground-card-open"
              aria-label={`${card.openLabel ?? 'Edit'} ${card.title}`}
              onClick={card.onOpen}
            >
              {card.openLabel ?? 'Edit'}
            </button>
          ) : null}
        </section>
      ))}
      {props.children}
    </section>
  );
}
