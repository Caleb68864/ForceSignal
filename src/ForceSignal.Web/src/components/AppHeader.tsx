import type { ReactNode } from 'react';
import './AppHeader.css';

type LinkState = 'live' | 'reconnecting' | 'offline';

export type AppHeaderProps = {
  title: string;
  system?: string;
  onBack?: () => void;
  backLabel?: string;
  roomCode?: string;
  onRoomChip?: () => void;
  linkState?: LinkState;
  onHelp?: () => void;
  onMenu?: () => void;
  menuOpen?: boolean;
  publicMode?: boolean;
  onExitPublic?: () => void;
  children?: ReactNode;
};

export function AppHeader({
  title, system, onBack, backLabel, roomCode, onRoomChip, linkState, onHelp, onMenu,
  menuOpen, publicMode = false, onExitPublic, children,
}: AppHeaderProps) {
  return (
    <header className="app-header" data-testid="app-header">
      <div className="app-header-row">
        {onBack && !publicMode ? <button type="button" className="ghost app-header-back" aria-label={backLabel ?? 'Back'} onClick={onBack}>‹</button> : null}
        <div className="app-header-title">
          {system ? <small className="app-header-system">{system}</small> : null}
          <h1>{title}</h1>
        </div>
        {publicMode ? <button type="button" className="ghost" onClick={onExitPublic}>Exit Public Display</button> : <>
          {roomCode ? <button type="button" className="ghost room-chip" title={roomCode} aria-label={`Room ${roomCode}: show the code and invite link`} onClick={onRoomChip} disabled={!onRoomChip}>{roomCode}</button> : null}
          {linkState ? <span className={`link-state ${linkState}`} title={`Realtime link ${linkState}`}>{linkState === 'live' ? 'Link live' : linkState === 'reconnecting' ? 'Reconnecting' : 'Link lost'}</span> : null}
          {onHelp ? <button className="ghost help-open" type="button" aria-haspopup="dialog" aria-label="How to play" onClick={onHelp}>How to play</button> : null}
          {onMenu ? <button type="button" className="ghost app-header-menu" aria-label="Game menu" aria-haspopup="dialog" aria-expanded={menuOpen === true} onClick={onMenu}>Menu</button> : null}
        </>}
      </div>
      {children !== undefined ? <div className="app-header-extra">{children}</div> : null}
    </header>
  );
}
