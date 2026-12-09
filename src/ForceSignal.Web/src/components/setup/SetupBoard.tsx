import type { ReactElement } from 'react';
import type { SetupStatus, SetupCard } from '../../lib/setupStatus.ts';
import './SetupBoard.css';

export type BoardTarget = 'numbers' | 'table' | 'fleet';
export function SetupBoard(props: { status: SetupStatus; onOpen: (target: BoardTarget) => void }): ReactElement {
  const badge: Record<SetupCard['state'], string> = { todo: 'To do', done: 'Done', locked: 'Set by the host', waiting: 'Waiting' };
  return (
    <section className="setup-board" aria-label="Setup board">
      {props.status.cards.map((card) => (
        <article className={`setup-card state-${card.state}`} aria-label={card.title} key={card.id}>
          <div className="setup-card-head"><h2>{card.title}</h2><span className="setup-badge">{badge[card.state]}</span></div>
          <p className="setup-summary">{card.summary}</p>
          {card.warnings.length > 0 ? <ul className="setup-warnings" aria-label="Warnings">{card.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
          {card.id === 'rules' ? <button type="button" onClick={() => props.onOpen('numbers')}>{card.state === 'todo' ? 'Enter numbers' : !props.status.isHost ? 'View numbers' : 'Edit numbers'}</button> : null}
          {card.id === 'table' ? <button type="button" onClick={() => props.onOpen('table')}>{props.status.isHost ? 'Edit table and points' : 'View table and points'}</button> : null}
          {card.id === 'force' ? <button type="button" onClick={() => props.onOpen('fleet')}>{card.state === 'todo' ? 'Add ships' : 'Edit your force'}</button> : null}
          {card.id === 'players' ? <ul className="setup-players">{props.status.players.map((player) => <li key={player.id}><span>{player.name}{player.isMe ? ' (you)' : ''}</span><small>{player.role} · {player.ready ? 'Ready' : 'Setting up'} · {player.online ? 'Online' : 'Offline'} · {player.shipCount} {player.shipCount === 1 ? 'ship' : 'ships'}</small></li>)}</ul> : null}
        </article>
      ))}
    </section>
  );
}
