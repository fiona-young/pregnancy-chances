import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { hashFor, pageTitle, parseHash } from '../flow/route.ts';
import type { Page } from '../flow/route.ts';

const onWeb = (): boolean => Platform.OS === 'web' && typeof window !== 'undefined';

/** The page the address bar names when the app opens, or null for no address or an unknown one. Web only. */
export function pageFromAddress(): Page | null {
  return onWeb() ? parseHash(window.location.hash) : null;
}

export interface HashRoute {
  /** The page being shown now. */
  current: Page;
  /** Show a page named by the address, if the answers held allow it. Returns false if it cannot be shown. */
  open: (target: Page) => boolean;
  /** The address named a page that cannot be shown. `atStart` is true when it was the link the app opened with. */
  onMissed: (atStart: boolean) => void;
}

/**
 * Keeps the address bar and the page being shown in step on the web (nothing happens on iOS and Android).
 *
 * - Moving to a page adds a history entry, so the browser's Back and Forward buttons move through the pages.
 * - Back, Forward, a typed address and a clicked link are read from the address and shown through `open`.
 * - An address that cannot be shown is put back to the page that is showing, and `onMissed` says so.
 * - The tab title names the page.
 *
 * The address holds only the name of the page (see route.ts), never an answer.
 */
export function useHashRoute({ current, open, onMissed }: HashRoute): void {
  const latest = useRef({ current, open, onMissed });
  useEffect(() => {
    latest.current = { current, open, onMissed };
  });
  // The first address is replaced rather than added to, so Back leaves the app instead of returning to a blank entry.
  const placed = useRef(false);

  // An address the app was opened with that names a page that needs answers, or names nothing at all.
  useEffect(() => {
    if (!onWeb()) return;
    const hash = window.location.hash;
    if (hash === '' || hash === '#' || hash === '#/') return;
    const target = parseHash(hash);
    if (target === latest.current.current) return;
    if (target === null || !latest.current.open(target)) latest.current.onMissed(true);
  }, []);

  useEffect(() => {
    if (!onWeb()) return;
    const onPop = () => {
      const now = latest.current;
      const target = parseHash(window.location.hash);
      if (target === now.current) return;
      if (target !== null && now.open(target)) return;
      // Not a page that can be shown: put the address back to the page that is.
      window.history.replaceState(null, '', hashFor(now.current));
      if (target !== null) now.onMissed(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!onWeb()) return;
    document.title = pageTitle(current);
    const want = hashFor(current);
    if (window.location.hash !== want) {
      if (placed.current) window.history.pushState(null, '', want);
      else window.history.replaceState(null, '', want);
    }
    placed.current = true;
  }, [current]);
}
