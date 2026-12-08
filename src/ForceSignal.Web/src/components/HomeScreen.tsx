import type { ReactElement } from 'react';
import { describeRecent, maxRecentGames, type RecentGame } from '../lib/recentGames.ts';
import { LegalNotice } from './LegalNotice.tsx';
import type { NoticeTone } from './ActionBar.tsx';
import './HomeScreen.css';

export function HomeScreen({ recents, now, onOpenRecent, onForgetRecent, onNewGame, onJoin, onExportBackup, onRestoreBackup, message, busy = false }: {
  recents: RecentGame[]; now?: number;
  onOpenRecent: (game: RecentGame) => void; onForgetRecent: (game: RecentGame) => void;
  onNewGame: () => void; onJoin: () => void;
  onExportBackup: () => void; onRestoreBackup: () => void;
  message?: { text: string; tone: NoticeTone } | null; busy?: boolean;
}): ReactElement {
  return (
    <section className="home" aria-label="Home">
      <section aria-label="Recent games">
        <h2>Recent games</h2>
        {recents.length === 0 ? <p className="home-empty">No games on this device yet.</p> : (
          <ul className="home-recents">
            {recents.slice(0, maxRecentGames).map((game) => {
              const { title, detail } = describeRecent(game, now);
              return (
                <li key={`${game.system}:${game.key}`}>
                  <div className="home-game-copy"><strong>{title}</strong><small>{detail}</small></div>
                  <button type="button" className="home-open" aria-label={`Open ${title}`} disabled={busy} onClick={() => onOpenRecent(game)}>Open</button>
                  <button type="button" className="ghost" aria-label={`Forget ${title}`} onClick={() => onForgetRecent(game)}>Forget</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <button type="button" className="home-primary" onClick={onNewGame}>Start a new game</button>
      <button type="button" className="ghost" onClick={onJoin}>Join with a room code</button>
      <details className="home-more">
        <summary>More</summary>
        <button type="button" className="ghost" onClick={onExportBackup}>Export Last Device Backup</button>
        <button type="button" className="ghost" onClick={onRestoreBackup}>Restore Match From Backup</button>
      </details>
      {message?.text ? <p className={`auth-status ${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}
      <LegalNotice />
    </section>
  );
}
