# Adverts

Adverts are **off**. The app ships with none, loads nothing from an ad network, and stores nothing. This page says how to switch them on, what is built, and what is not.

## What is built

| Part | Where | What it does |
|---|---|---|
| Settings | `src/ads/config.ts` | Reads five build-time settings. Adverts are on only if the switch is `true` **and** the publisher id and slot id match a strict pattern. Anything else leaves them off. |
| Where | `src/ads/policy.ts` | Only the start page, the explore page and the sources page may show an advert. Every page after a personal answer is excluded, and a test checks it. |
| Choice | `src/ads/state.ts`, `src/ads/consent.ts` | Not chosen, allowed, declined. The choice is the only thing stored (browser local storage, web only). |
| Screen | `src/ads/AdArea.tsx` | A card with **Allow adverts** and **No adverts** (same weight), a privacy policy link if one is set, then one labelled advert and an **Ad choices** button. |
| Network | `src/ads/adsense.ts` | After "Allow adverts" only: adds Google's script and one ad unit, requested as **not personalised**. Built with DOM calls that set one value at a time, never from a string of markup. |

Until the person chooses, the card is all that is on the page. No script from Google is added.

## Switching on for the web

1. Create an AdSense account and add the site (it must be live on its own domain, with the privacy policy published). Create one display ad unit and note its **slot id**.
2. In AdSense, **turn auto ads off** and block the sensitive categories that do not belong beside fertility figures (at least "Sexual and reproductive health", and weight loss). Google's auto ads can place adverts anywhere, which defeats the rule in `policy.ts`.
3. Build with the settings. They are public values, not secrets:

   ```bash
   EXPO_PUBLIC_ADS_ENABLED=true \
   EXPO_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX \
   EXPO_PUBLIC_ADSENSE_SLOT=XXXXXXXXXX \
   EXPO_PUBLIC_PRIVACY_URL=https://your-domain.example/privacy \
   EXPO_PUBLIC_ADS_TEST=true \
   npm run web
   ```

   `EXPO_PUBLIC_ADS_TEST` defaults to test adverts (they earn nothing and are safe to click). Set it to `false` only for the final build, and never click your own live adverts.
4. Add an `ads.txt` file at the root of the site, with the line AdSense gives you.
5. Update `docs/privacy-policy.md` (keep the "Adverts" section) and republish it.

## What this does not cover

- **Google's consent message for the UK and EU.** My understanding is that Google requires a consent tool it has certified (its own "Privacy & messaging" in AdSense is free) before it serves adverts to people in the UK and EEA. The card in the app is an extra gate that stops anything loading before a choice. It is **not** a certified tool. Check Google's current EU user consent policy before switching on for those visitors.
- **Personalised adverts.** Not built, and not allowed here: Google's policy bars personalised adverts based on health information, and this app is about health.
- **iOS and Android.** `AdArea` shows nothing on the phones. Adding adverts to the apps means adding Google's mobile ads SDK (`react-native-google-mobile-ads`), which needs a development build instead of Expo Go, an AdMob account and app ids in `app.json`, Google's consent flow (UMP), and App Tracking Transparency on iOS. It also changes what the app must declare: Apple's privacy details and Google Play's Data safety form both say "no data collected" today. That change should be made with the SDK, not before.
- **The advert itself.** Whatever Google serves is Google's choice. On a fertility page expect adverts for clinics and baby products even with the blocks above; check what is being shown.
