import { useState } from 'react';
import { Platform } from 'react-native';
import { parseConsent } from './state.ts';
import type { AdConsent } from './state.ts';

const KEY = 'pregnancy-chances.ad-choice';

const onWeb = (): boolean => Platform.OS === 'web' && typeof window !== 'undefined';

/** Held for the session where nothing can be stored (the other platforms, or a browser that blocks storage). */
let session: AdConsent = 'unset';

function readStored(): AdConsent {
  if (!onWeb()) return session;
  try {
    return parseConsent(window.localStorage.getItem(KEY));
  } catch {
    return session;
  }
}

function writeStored(value: AdConsent): void {
  session = value;
  if (!onWeb()) return;
  try {
    if (value === 'unset') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

/**
 * The choice about adverts. It is the only thing the app ever stores, and only on the web, only once adverts are on
 * and the person has chosen. Nothing about their answers is kept.
 */
export function useAdConsent(): [AdConsent, (value: AdConsent) => void] {
  const [consent, setConsent] = useState<AdConsent>(readStored);
  return [
    consent,
    (value) => {
      writeStored(value);
      setConsent(value);
    },
  ];
}
