# Portfolio

[![deploy](https://github.com/RAJDAKASH/RAJDAKASH.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/RAJDAKASH/RAJDAKASH.github.io/actions/workflows/deploy.yml)

Source for [rajdakash.github.io](https://rajdakash.github.io), hosted free on GitHub Pages.

The site goes live only if its own checks pass.

## What is here

| Folder | What it holds |
|---|---|
| `site/` | The whole site: one HTML file, three font files and a few small extras. There is no build step. |
| `tests/` | Checks that run in a real browser, on a desktop and a phone screen. |
| `tools/` | A small preview server, and a script that reads the latest CI run of each project so the page can show it. |

## What the checks cover

- No accessibility problems, in the light and the dark theme.
- Every text has enough contrast. This is measured directly, because the usual tool cannot judge text on tinted panels.
- The page never scrolls sideways, and it loads with no errors.
- It is fully readable with JavaScript turned off.
- Every link points somewhere real, and an unknown address shows the 404 page.
- Every picture loads, and the portrait has a name for screen readers.
- The theme button works and remembers the choice.
- The bug-planting panel turns one suite red and then green again.
- The headline numbers match what the page lists.

Each of these was broken once on purpose, to confirm that the matching check fails.

## Run it

```
npm install
npx playwright install chromium
npm start     # http://127.0.0.1:4173
npm test
```

To check the deployed site instead of the local copy:

```
SITE_URL=https://rajdakash.github.io npm test
```

## Fonts

Geist, Geist Mono and Instrument Serif, used under the SIL Open Font License. The licence text is in `site/fonts/LICENSE.txt`.
