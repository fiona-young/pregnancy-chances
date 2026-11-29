/**
 * Whether adverts are on, and how they are set up. They are OFF unless every part is given and valid, so a missing or
 * mistyped value can never turn them on half way. See docs/ads.md for how to switch them on.
 *
 * The values are read from build-time settings (names starting EXPO_PUBLIC_), which end up in the app itself, so they
 * must not be secrets. An AdSense publisher id and an ad slot id are public: they appear in the page source of every
 * site that shows adverts.
 */

export interface AdsConfig {
  /** True only when adverts are switched on and the ids are valid. */
  enabled: boolean;
  /** The AdSense publisher id, such as ca-pub-1234567890123456. Empty when adverts are off. */
  client: string;
  /** The AdSense ad unit id (digits). Empty when adverts are off. */
  slot: string;
  /** Asks for test adverts, which earn nothing and are safe to click, until this is set to "false". */
  testMode: boolean;
  /** Link to the privacy policy, shown on the consent card. Empty when there is none. */
  privacyUrl: string;
}

export const CLIENT_PATTERN = /^ca-pub-\d{16}$/;
export const SLOT_PATTERN = /^\d{6,12}$/;
/** An https link with no spaces, quotes or angle brackets in it. */
export const URL_PATTERN = /^https:\/\/[^\s"'<>]+$/;

export interface AdsSettings {
  enabled?: string;
  client?: string;
  slot?: string;
  test?: string;
  privacyUrl?: string;
}

export function readAdsConfig(settings: AdsSettings): AdsConfig {
  const privacyUrl = settings.privacyUrl && URL_PATTERN.test(settings.privacyUrl) ? settings.privacyUrl : '';
  const ready =
    settings.enabled === 'true' &&
    settings.client !== undefined &&
    CLIENT_PATTERN.test(settings.client) &&
    settings.slot !== undefined &&
    SLOT_PATTERN.test(settings.slot);
  if (!ready) return { enabled: false, client: '', slot: '', testMode: true, privacyUrl };
  return {
    enabled: true,
    client: settings.client!,
    slot: settings.slot!,
    // Test adverts until it is said, in so many words, that real ones should be shown.
    testMode: settings.test !== 'false',
    privacyUrl,
  };
}

// Each name is written out in full so the build can replace it with its value.
export const ADS: AdsConfig = readAdsConfig({
  enabled: process.env.EXPO_PUBLIC_ADS_ENABLED,
  client: process.env.EXPO_PUBLIC_ADSENSE_CLIENT,
  slot: process.env.EXPO_PUBLIC_ADSENSE_SLOT,
  test: process.env.EXPO_PUBLIC_ADS_TEST,
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL,
});
