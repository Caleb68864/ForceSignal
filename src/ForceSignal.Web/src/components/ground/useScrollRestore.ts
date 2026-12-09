import { useEffect, useRef } from 'react';

/**
 * Puts a reloaded ground game back where the player was scrolled to (playtest p3).
 *
 * The browser restores scroll while the page is still the short "reopening" screen, because the game
 * is read from the server after the page loads, so it lands at the top. This keeps the last position
 * seen while a game was on screen in sessionStorage and applies it once, when the game first appears.
 * Nothing is recorded before then, so the browser's own jump to the top cannot overwrite it.
 */
export function useScrollRestore(key: string, ready: boolean) {
  const restored = useRef(false);

  useEffect(() => {
    if (!ready) return undefined;
    if (!restored.current) {
      restored.current = true;
      try {
        const saved = Number(window.sessionStorage.getItem(key));
        if (saved > 0) {
          window.requestAnimationFrame(() => window.scrollTo(0, saved));
        }
      } catch {
        // Storage can be blocked; the page then simply opens at the top.
      }
    }

    const onScroll = () => {
      try {
        window.sessionStorage.setItem(key, String(Math.round(window.scrollY)));
      } catch {
        // See above.
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [key, ready]);
}
