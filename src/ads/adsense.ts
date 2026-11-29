import type { AdsConfig } from './config.ts';

/**
 * Google AdSense on the web. Nothing here runs until the person has allowed adverts (see consent.ts), and it only ever
 * builds the page with DOM calls that set one value at a time, never by writing markup from a string. The ids it
 * uses were checked against a strict pattern in config.ts.
 */

const SCRIPT_ID = 'adsense-script';

interface AdsWindow {
  adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
}

/** Adds Google's script to the page once. */
function loadScript(client: string): void {
  if (document.getElementById(SCRIPT_ID)) return;
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.appendChild(script);
}

/**
 * Puts one advert in `host` and returns a function that takes it out again.
 * The advert is requested as not personalised, so it is chosen from the page and not from the person.
 */
export function showAdvert(host: HTMLElement, config: AdsConfig): () => void {
  loadScript(config.client);
  const unit = document.createElement('ins');
  unit.className = 'adsbygoogle';
  unit.style.display = 'block';
  unit.setAttribute('data-ad-client', config.client);
  unit.setAttribute('data-ad-slot', config.slot);
  unit.setAttribute('data-ad-format', 'auto');
  unit.setAttribute('data-full-width-responsive', 'true');
  if (config.testMode) unit.setAttribute('data-adtest', 'on');
  host.appendChild(unit);

  const w = window as unknown as AdsWindow;
  const queue = (w.adsbygoogle ??= []);
  queue.requestNonPersonalizedAds = 1;
  try {
    queue.push({});
  } catch {
    // Google throws if the unit was already filled; there is nothing to do.
  }
  return () => unit.remove();
}
