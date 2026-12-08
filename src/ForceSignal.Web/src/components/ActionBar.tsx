import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useStickyClearance } from '../lib/useStickyClearance.ts';
import './ActionBar.css';

export type NoticeTone = 'success' | 'error' | 'info';
export type Notice = { text: string; tone: NoticeTone; key: number; at: number };
export type ActionBarAction = { label: string; onClick: () => void; disabled: boolean };
const emptyNotice: Notice = { text: '', tone: 'info', key: 0, at: 0 };

export function ActionBar({ heading, you, waiting, yourMove, action, secondary, hint, notice, onDismiss }: {
  heading?: string | null; you?: string | null; waiting?: string | null; yourMove?: boolean;
  action?: ActionBarAction | null; secondary?: ActionBarAction | null; hint?: string | null;
  notice?: Notice; onDismiss?: () => void;
}): ReactElement {
  const currentNotice = notice ?? emptyNotice;
  useEffect(() => {
    if (!currentNotice.text || currentNotice.tone === 'error' || !onDismiss) return undefined;
    const timer = window.setTimeout(onDismiss, 8000);
    return () => window.clearTimeout(timer);
  }, [currentNotice, onDismiss]);

  const bar = useStickyClearance<HTMLElement>();
  return (
    <section ref={bar} className={yourMove ? 'next-step action-bar your-move' : 'next-step action-bar'} data-testid="next-step" aria-label="What to do next">
      {heading || you ? (
        <div className="next-step-guide">
          {heading ? <span className="label">{heading}</span> : null}
          {you ? <strong>{you}</strong> : null}
          {waiting ? <span className="next-step-waiting">{waiting}</span> : null}
          {action ? <button type="button" className="next-step-action" disabled={action.disabled} onClick={action.onClick}>{action.label}</button> : null}
          {secondary ? <button type="button" className="ghost next-step-action" disabled={secondary.disabled} onClick={secondary.onClick}>{secondary.label}</button> : null}
          {hint ? <small className="command-blocker">{hint}</small> : null}
        </div>
      ) : null}
      <div className={`next-step-notice ${currentNotice.tone}`} role={currentNotice.tone === 'error' ? 'alert' : 'status'}>
        {currentNotice.text ? <><span>{currentNotice.text}</span>{onDismiss ? <button className="ghost" type="button" aria-label="Dismiss message" onClick={onDismiss}>×</button> : null}</> : null}
      </div>
    </section>
  );
}
