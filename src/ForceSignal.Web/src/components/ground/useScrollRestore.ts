import { useEffect, useRef } from 'react';

export const maxRestoreFrames = 90;

/** Puts a reloaded ground game back where the player was scrolled to. */
export function useScrollRestore(key: string, ready: boolean) {
  // The key whose saved position has been dealt with (restored, cancelled by the player, or none to
  // restore). A later run for the same key only records; a run for a new key restores again.
  const restoredKey = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return undefined;
    const needsRestore = restoredKey.current !== key;

    let frame: number | null = null;
    let frames = 0;
    let finished = false;
    let recording = false;

    const onScroll = () => {
      if (!recording) return;
      try {
        window.sessionStorage.setItem(key, String(Math.round(window.scrollY)));
      } catch {
        // Storage can be blocked; the page then simply opens at the top.
      }
    };

    const removeCancelListeners = () => {
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
    };

    const finish = (scroll: boolean, saved: number) => {
      if (finished) return;
      finished = true;
      restoredKey.current = key;
      if (frame !== null) window.cancelAnimationFrame(frame);
      removeCancelListeners();
      if (scroll) window.scrollTo(0, saved);
      recording = true;
      window.addEventListener('scroll', onScroll, { passive: true });
    };

    const cancel = () => finish(false, 0);
    let saved = 0;
    try {
      if (needsRestore) saved = Number(window.sessionStorage.getItem(key));
    } catch {
      // Storage can be blocked; the page then simply opens at the top.
    }

    if (saved > 0) {
      window.addEventListener('wheel', cancel, { passive: true });
      window.addEventListener('touchstart', cancel, { passive: true });
      window.addEventListener('keydown', cancel, { passive: true });
      const restore = () => {
        frame = null;
        if (finished) return;
        frames += 1;
        if (document.documentElement.scrollHeight - window.innerHeight >= saved || frames >= maxRestoreFrames) {
          finish(true, saved);
          return;
        }
        frame = window.requestAnimationFrame(restore);
      };
      frame = window.requestAnimationFrame(restore);
    } else {
      restoredKey.current = key;
      recording = true;
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      removeCancelListeners();
      window.removeEventListener('scroll', onScroll);
    };
  }, [key, ready]);
}
