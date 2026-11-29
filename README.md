# Pregnancy Chances

A cross-platform app (web, iOS, Android) that shows natural-conception chances by age: the chance of a positive test per cycle, cycles to conceive, and the chance of a live birth at each stage of a pregnancy. The question flow follows the owner's flow diagram.

## Layout

| Path | What it is |
|---|---|
| `src/model/` | The odds engine. Pure TypeScript, no dependencies. |
| `src/flow/` | The question flow as a state machine, plus the wording for each voice. |
| `src/data/` | NCHS first-births table, generated from `data/nchs/*.csv`. |
| `src/screens/`, `src/ui/` | React Native screens and shared components. |
| `src/sources/register.ts` | The bibliography shown in the app. |
| `src/ads/` | Adverts, **off by default**: settings, the pages that may show one, the choice, the web advert. |
| `assets/` | The app icons and splash pictures, drawn by `scripts/make-icons.ts`. |
| `docs/source-register.md` | Verified source register and the modelling decisions. |
| `docs/flow-assumptions.md` | Where the flow diagram was ambiguous. |
| `docs/privacy-policy.md` | Draft privacy policy for the stores (fill in the brackets). |
| `docs/store-listing.md` | Store names, descriptions, keywords and privacy answers. |
| `docs/ads.md` | How to switch adverts on, and what that does not cover. |
| `test/` | Tests for the model, the NCHS functions and the flow. |

## Commands

```bash
npm test            # model, NCHS and flow tests (Node's built-in runner, no install needed)
npm run build:data  # regenerate src/data/nchsFirstBirths.generated.ts from the CSV
npm run build:icons # redraw the icons and splash pictures in assets/
npm run typecheck   # needs the packages installed
npm run web         # run in the browser
npm run ios         # or: npm run android
```

## The model in one paragraph

Chance of a positive test per cycle comes from PRESTO (a North American cohort of couples planning a pregnancy). Chance of a live birth given a positive test around the day a period is due uses PRESTO's 20.4% miscarriage rate as the 30-34 baseline, scaled by the age odds ratios from a Norwegian register study. Later stages are interpolated between the sheet's anchor ages (19, 23, 28, 33, 38, 43, 48), and every figure carries a label: published, derived, extrapolated or assumption. See `docs/source-register.md`.

## Privacy

Nothing is stored or sent. There are no accounts and no network calls, and **no adverts unless you switch them on** (`docs/ads.md`). If you do, the web version stores one thing, the choice about adverts, and loads nothing from an ad network until the person allows it; adverts never appear after a personal answer. On the web each page has an address such as `#/age` for the breadcrumb trail and the browser's Back button; it names the page only and never holds an answer. Pregnancy and fertility information is health data under GDPR, so any future feature that stores or sends it needs explicit consent first.
