import type { Page } from '../flow/route.ts';
import type { AdsConfig } from './config.ts';
import { adAllowedOn } from './policy.ts';

/** What the person chose about adverts. `unset` means they have not been asked yet (or asked to be asked again). */
export type AdConsent = 'allowed' | 'declined' | 'unset';

/** Reads a stored choice. Anything that is not exactly one of the two choices counts as not chosen. */
export const parseConsent = (raw: unknown): AdConsent => (raw === 'allowed' || raw === 'declined' ? raw : 'unset');

/** What to show in the advert area of a page. */
export type AdState =
  /** Nothing: adverts are off, or this page may not show one. */
  | 'off'
  /** The question: no choice made yet, so no advert and nothing from an ad network is loaded. */
  | 'ask'
  /** Adverts were declined. */
  | 'declined'
  /** Adverts were allowed: load the ad network and show the advert. */
  | 'show';

export function adState(config: AdsConfig, page: Page, consent: AdConsent): AdState {
  if (!config.enabled || !adAllowedOn(page)) return 'off';
  if (consent === 'unset') return 'ask';
  return consent === 'allowed' ? 'show' : 'declined';
}
