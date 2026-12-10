import { useCallback, useEffect, useState } from 'react';
import { bothSides, readGroundSide, writeGroundSide, type GroundSide } from '../../lib/groundSide.ts';
import type { GroundSystem } from '../../lib/screen.ts';

export function useGroundSide(
  system: GroundSystem,
  gameId: string | null,
  sides: readonly string[],
): [GroundSide, (choice: GroundSide) => void] {
  const joinedSides = sides.join('\u0000');
  const [choice, setChoiceState] = useState<GroundSide>(() =>
    gameId === null ? bothSides : readGroundSide(system, gameId, sides),
  );

  useEffect(() => {
    setChoiceState(gameId === null ? bothSides : readGroundSide(system, gameId, joinedSides.split('\u0000')));
  }, [system, gameId, joinedSides]);

  const setChoice = useCallback(
    (next: GroundSide) => {
      if (gameId === null) return;
      writeGroundSide(system, gameId, next);
      setChoiceState(next);
    },
    [system, gameId],
  );

  return [choice, setChoice];
}
