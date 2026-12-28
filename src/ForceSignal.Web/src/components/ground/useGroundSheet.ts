import { useCallback, useState } from 'react';

export type GroundSheetProps = {
  sheet?: string | null;
  onOpenSheet?: (name: string) => void;
  onCloseSheet?: () => void;
  /** A menu or help overlay is up over the sheet: keep it mounted but out of reach and out of the accessibility tree. */
  sheetCovered?: boolean;
};

export function useGroundSheet<T extends string>(
  allowed: readonly T[],
  props: GroundSheetProps,
): { sheet: T | null; open: (name: T) => void; close: () => void } {
  const [localSheet, setLocalSheet] = useState<T | null>(null);
  const { sheet: propSheet, onOpenSheet, onCloseSheet } = props;
  const controlled = propSheet !== undefined;

  const open = useCallback(
    (name: T) => {
      if (!allowed.includes(name)) return;
      if (controlled) {
        onOpenSheet?.(name);
      } else {
        setLocalSheet(name);
      }
    },
    [allowed, controlled, onOpenSheet],
  );

  const close = useCallback(() => {
    if (controlled) {
      onCloseSheet?.();
    } else {
      setLocalSheet(null);
    }
  }, [controlled, onCloseSheet]);

  const sheet = controlled ? (allowed.includes(propSheet as T) ? (propSheet as T) : null) : localSheet;

  return { sheet, open, close };
}
