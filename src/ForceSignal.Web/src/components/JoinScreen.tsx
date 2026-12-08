import type { ReactElement, FormEvent } from 'react';
import type { NoticeTone } from './ActionBar.tsx';
import './JoinScreen.css';

type Message = { text: string; tone: NoticeTone };

export function JoinScreen({ displayName, onDisplayName, joinCode, onJoinCode, onJoin, busy, message }: {
  displayName: string; onDisplayName: (value: string) => void;
  joinCode: string; onJoinCode: (value: string) => void;
  onJoin: () => void; busy: boolean; message?: Message | null;
}): ReactElement {
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onJoin(); };
  return (
    <section className="panel join-screen" aria-label="Join a room">
      <form className="auth-form" onSubmit={submit}>
        <label>Room code<input value={joinCode} onChange={(event) => onJoinCode(event.target.value.toUpperCase())} /></label>
        <label>Display name<input value={displayName} onChange={(event) => onDisplayName(event.target.value)} /></label>
        <p>Four words, like PIVOT-VIOLET-SEVEN-INDIGO.</p>
        <button type="submit" disabled={busy}>Join Match</button>
      </form>
      {message?.text ? <p className={`auth-status ${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}
    </section>
  );
}
