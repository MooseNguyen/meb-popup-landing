# The Holiday Edit: vendor landing page

One-page site where brands read everything about Meb club's pop-up "The Holiday Edit" (15–17 January 2027, Daynee Coffee & Bar) and then open a Google Form to register. It includes an interactive 3D map of the venue zones and their prices.

## Stack

- Vite + TypeScript, no UI framework. The page is static HTML, so search engines and link previews (Instagram, Zalo, Facebook) read the full content without running JavaScript.
- three.js renders the zone map. It is loaded only when the map scrolls into view (`import()` in `src/zone-map.ts`), so the text and the register buttons never wait for it.
- Playwright for end-to-end tests, ESLint + Prettier for code style.

## Setup

Requires Node 22+.

```bash
npm install
cp .env.example .env.local   # fill in the values, see below
npm run dev
```

## Environment variables

| Name                     | Required                | Description                                                                                                                              |
| ------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_REGISTER_FORM_URL` | yes (build)             | Google Form the register buttons open. Must be `https://docs.google.com/forms/...` or `https://forms.gle/...`.                           |
| `VITE_SITE_URL`          | yes (build, non-Vercel) | Public origin of the site, used for the canonical URL and the absolute `og:image` URL. On Vercel it falls back to the production domain. |

Both values are public: they appear in the HTML. They are configuration, not secrets.

`npm run build` fails if either value is missing or invalid, so the page can never ship with a register button that goes nowhere. `npm run dev` only warns and uses placeholders.

## Scripts

| Command                                        | What it does                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                                  | Dev server on http://localhost:5173                                            |
| `npm run build`                                | Type-check and build to `dist/`                                                |
| `npm run preview`                              | Serve the production build                                                     |
| `npm test`                                     | Build with test env values and run Playwright (desktop + mobile)               |
| `npm run lint` / `npm run format`              | ESLint / Prettier                                                              |
| `npm run images:optimize -- "<Space raw dir>"` | Regenerate `public/images` and `public/og-image.jpg` from the raw venue photos |

## Editing content

- All text and prices are in `index.html`. Zone prices live only there (the zone buttons); the 3D map reads zone ids, not prices.
- The 3D layout of the venue is in `src/scene/layout.ts`. Change the tile rectangles to move zones.
- Photos: add the raw file name and a slug to `PHOTOS` in `scripts/optimize-images.mjs`, run the script, then reference `/images/<slug>-640.webp` (and `.avif`) in the HTML.

## Deploy (Vercel)

1. Import the repository in Vercel (framework preset: Vite).
2. Set `VITE_REGISTER_FORM_URL` in Project Settings > Environment Variables (Production and Preview). Set `VITE_SITE_URL` too if you use a custom domain.
3. Deploy. Check the share preview with the Facebook Sharing Debugger after the first deploy.

## Decisions worth knowing

- **Zone split is illustrative.** The brief says where areas A, B and C are, but not how B and C are divided into B1/B2 and C1–C3. The 3D map shows a plausible split and the page says it is a sketch. Replace it in `src/scene/layout.ts` once the client sends a floor plan.
- **Photos.** Only photos without clearly identifiable visitors are used. The optimize script drops all EXIF metadata, because iPhone photos carry GPS coordinates.
- **3D accessibility.** The zone buttons are the real control and work with keyboard and screen readers; the canvas mirrors them. Without WebGL the map is replaced by a photo and the list still has every price. Drag only rotates horizontally (`touch-action: pan-y`), so the map never traps page scrolling on phones. The map renders on demand and stops when nothing moves.
- **Fonts.** Self-hosted (no request to Google Fonts). The display face ships one weight with only latin + vietnamese subsets (~105 KB).
- **TypeScript 6, not 7.** `typescript-eslint` does not support TypeScript 7 yet.
- **Inspiration images.** The client's Mood&Tone references belong to other brands. They were used for style direction only; nothing from them is copied into the page.
