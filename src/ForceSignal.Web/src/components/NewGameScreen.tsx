import type { ReactElement, FormEvent } from 'react';
import type { GroundSystem } from '../lib/screen.ts';
import type { FeatureFlags } from '../types.ts';
import type { NoticeTone } from './ActionBar.tsx';
import './NewGameScreen.css';

type Message = { text: string; tone: NoticeTone };

export function NewGameScreen({ features, featuresUnread, onCheckAgain, displayName, onDisplayName, onCreateFullThrust, onChooseGround, busy, message }: {
  features: FeatureFlags; featuresUnread: boolean; onCheckAgain: () => void;
  displayName: string; onDisplayName: (value: string) => void;
  onCreateFullThrust: () => void; onChooseGround: (system: GroundSystem) => void;
  busy: boolean; message?: Message | null;
}): ReactElement {
  const hasGround = features.starGrunt || features.dirtside;
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onCreateFullThrust(); };
  return (
    <section className="panel new-game" aria-label="New game">
      <h2>Which game</h2>
      <div role="group" aria-label="Game system" className="system-picker">
        <button type="button" aria-pressed="true" className="system-choice selected"><span>Full Thrust</span><small>fleets</small></button>
        {features.starGrunt ? <button type="button" className="system-choice" onClick={() => onChooseGround('stargrunt')}><span>StarGrunt II</span><small>infantry</small></button> : null}
        {features.dirtside ? <button type="button" className="system-choice" onClick={() => onChooseGround('dirtside')}><span>Dirtside II</span><small>vehicles</small></button> : null}
      </div>
      {hasGround ? <p className="system-hint">StarGrunt II and Dirtside II open their own setup.</p> : null}
      {featuresUnread ? <><p className="features-note" role="status">The server did not say which other games it offers, so StarGrunt and Dirtside are hidden for now.</p><button className="ghost" type="button" onClick={onCheckAgain}>Check Again</button></> : null}
      <form className="auth-form" onSubmit={submit}>
        <label>Display name<input value={displayName} onChange={(event) => onDisplayName(event.target.value)} /></label>
        <p>A room is created at once. You can enter the rules numbers on the setup screen.</p>
        <button type="submit" disabled={busy}>Create Match</button>
      </form>
      {message?.text ? <p className={`auth-status ${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}
    </section>
  );
}
