import type { ReactElement, ReactNode } from 'react';
import { GameMenu } from '../GameMenu.tsx';

/** `discardSheet`: the game is over, so a setup sheet that was open underneath should not come back. */
export type MenuCloseOptions = { discardSheet?: boolean };

export function GroundMenu(props: {
  roomCode: string | null;
  you: string;
  concluded: boolean;
  busy: boolean;
  onSaveSnapshot: () => void;
  onExportLog: () => void;
  onEndGame: () => void;
  onLeave: () => void;
  onClose: (options?: MenuCloseOptions) => void;
  children?: ReactNode;
}): ReactElement {
  const actions = [
    { id: 'snapshot', label: 'Save snapshot', onClick: props.onSaveSnapshot },
    { id: 'log', label: 'Export log', onClick: props.onExportLog },
    {
      id: 'end',
      label: 'End game',
      tone: 'danger' as const,
      disabled: props.concluded || props.busy,
      hint: props.concluded ? 'This game has ended.' : null,
      keepOpen: true,
      onClick: () => {
        if (window.confirm('End this game for everyone? Nothing more can be played in it.')) {
          props.onEndGame();
          props.onClose({ discardSheet: true });
        }
      },
    },
    {
      id: 'leave',
      label: 'Leave game on this device',
      tone: 'danger' as const,
      keepOpen: true,
      onClick: () => {
        if (
          window.confirm(
            'Leave this game on this device? It stays on the server, but this device will not find it again.',
          )
        ) {
          props.onLeave();
        }
      },
    },
  ];

  return (
    <GameMenu roomCode={props.roomCode} you={props.you} actions={actions} onClose={() => props.onClose()}>
      {props.children}
    </GameMenu>
  );
}
