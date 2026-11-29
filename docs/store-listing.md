# Store listing: Pregnancy Chances

Text and answers for the App Store and Google Play. Limits are the ones I know of; the store forms show the current ones, so check them when you paste. Everything here describes the app **as it ships: no adverts, nothing collected**. If adverts are ever added to the phone apps, the privacy answers below must change first (see `docs/ads.md`).

## Name and subtitle

| Field | Text | Limit |
|---|---|---|
| App name | Pregnancy Chances | 30 characters |
| Subtitle (Apple) | Conception to birth, by age | 30 characters |
| Short description (Google Play) | Chances of conceiving and of a live birth, by age and stage, with sources. | 80 characters |

Other subtitles if you prefer: "Chances at every stage" or "Chances by age and stage".

## Full description

Pregnancy Chances shows how likely a pregnancy is, and how likely it is to end in a live birth, by age and by stage.

Answer a few questions about yourself, try a theoretical case, or just explore the data.

What you can see
• The chance of conceiving each cycle, and within a number of cycles, for any age from 18 to 50
• How those chances change if you start trying at a different age
• The chance of a live birth at each stage, from a positive test at 4 weeks and a scan with a heartbeat at 6 weeks, on to term
• Your own figure: enter your own chance per cycle, or conceptions out of cycles, and compare it with the standard for your age
• First births in the US in 2025: the ages of mothers and fathers, from his side or from hers (National Center for Health Statistics)

Honest about the evidence
Every figure is labelled Published, Derived, Extrapolated or Assumption, and a sources page explains how each one was made. Where the evidence is thin, especially for older ages and later stages, the app says so.

Private by design
Your answers stay on your device. There are no accounts and no tracking, and nothing is saved when you close the app.

These are averages for groups of people. They are not a prediction for one person and not medical advice. Talk to a doctor or midwife about your own situation.

*(Limit: 4,000 characters on both stores. The web version of this text should change if you switch adverts on, because "no tracking" is then no longer the whole story.)*

## Search keywords (Apple only, hidden, 100 characters, no spaces after commas)

conception,fertility,conceive,live birth,probability,odds,age,trying,cycles,miscarriage,first births

## Category and rating

- **Category:** Health & Fitness on both stores. Choose Medical only if you want the stricter review that comes with it.
- **Age rating:** answer each store's questionnaire honestly. The app has health information and figures about pregnancy loss, so expect a rating above the lowest. I have not run the questionnaires, so I cannot say which rating results.
- **Price:** free.

## Privacy answers (as shipped)

- **Apple, App Privacy ("nutrition label"):** Data Not Collected. Tracking: No.
- **Google Play, Data safety:** no data collected and no data shared. Data is not encrypted in transit because none is sent (the form's wording asks about data that is sent; answer that none is).
- **Google Play, Ads:** the app does not contain ads.
- **Apple, export compliance:** the app sets `usesNonExemptEncryption: false` in `app.json`, so the question is not asked at each upload. It is true while the app uses no encryption of its own.
- **Privacy policy URL (both stores):** the published address of `docs/privacy-policy.md`. A store will not accept the app without it.

## Review notes (Apple, "App Review Information")

No sign-in is needed and nothing is collected. The app shows population-level probabilities from published research, with a sources screen and a disclaimer; it does not diagnose or advise. Every figure carries a label for how well it is supported, and the screen "How these numbers were made" lists the papers. Contact: [your name, phone, email].

## Still to provide

- **Screenshots:** the stores list the required sizes in App Store Connect and Play Console. Take them from a real device or a simulator, on pages that hold no real person's details, such as the explore page and a "theoretical" case.
- **Support URL and marketing URL** (Apple), and a contact email (Google).
- **Developer accounts** in the name that will publish. A new personal Google Play account needs a closed test with at least 12 testers for 14 days before production access; check the current rule in Play Console.
- **A final app id.** `app.pregnancychances` in `app.json` is a placeholder. Search both stores for the name and the id, then set the id you want **before the first upload**: it cannot change after.
