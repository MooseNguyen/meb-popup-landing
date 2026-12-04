# The Holiday Edit: vendor landing page

One-page site where brands read everything about Meb club's pop-up "The Holiday Edit" (15–17 January 2027, Daynee Coffee & Bar) and then open a Google Form to register. It includes an interactive 3D map of the venue zones and their prices.

## Stack

- Vite + TypeScript, no UI framework. The page is static HTML, so search engines and link previews (Instagram, Zalo, Facebook) read the full content without running JavaScript.
- three.js renders the zone map. It is loaded only when the map scrolls into view (`import()` in `src/zone-map.ts`), so the text and the register buttons never wait for it.
- One scroll moment from [taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT), vendored unmodified in `public/vendor/taste-moments/` and served as plain files: `word-highlight` (the statement). `src/main.ts` loads it with a script tag, because Vite does not let source code import files from `public/`. Its CSS reads the token block at the top of `src/style.css`.
- [Lenis](https://github.com/darkroomengineering/lenis) (MIT, no dependencies, ~4 KB gzip) for inertial wheel scrolling (`src/smooth-scroll.ts`).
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

| Command                                        | What it does                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`                                  | Dev server on http://localhost:5173                                                   |
| `npm run build`                                | Type-check and build to `dist/`                                                       |
| `npm run preview`                              | Serve the production build                                                            |
| `npm test`                                     | Build with test env values and run Playwright (desktop + mobile)                      |
| `npm run lint` / `npm run format`              | ESLint / Prettier                                                                     |
| `npm run images:optimize -- "<Space raw dir>"` | Regenerate `public/images` and `public/og-image.jpg` from the raw venue photos        |
| `npm run grounds:render`                       | Regenerate the background tiles in `public/grounds` from `scripts/render-grounds.mjs` |

## Editing content

- All text and prices are in `index.html`. Zone prices live only there (the zone buttons); the 3D map reads zone ids, not prices.
- The 3D layout of the venue is in `src/scene/layout.ts`. Change the tile rectangles to move zones.
- Line drawings (shopping, cafe, party and stationery things: a bag, a cup, a gift, scissors, candy, an ornament and so on) are plain SVG files in `public/decor/`. Replace a file with one of the same name to change a drawing. Each one sits in `index.html` as `<span class="doodle doodle--CORNER" aria-hidden="true" style="--size: …; --tilt: …"><img alt=""></span>`: the place class (`tl`, `tr`, `bl`, `br`, `bc` for bottom centre, `ml` / `mr` for the side margins at the height `--y`, or `clip` for a paper clip over a box edge) places it; `doodle--extra` marks the ones phones leave out and `doodle--wide` the ones shown only from 1400px wide, where the side margins hold them; `doodle--bob` bobs instead of swaying.
- Garland colours come from `--decor-1` to `--decor-4` in `src/style.css`; a section can override them.
- Photos: add the raw file name and a slug to `PHOTOS` in `scripts/optimize-images.mjs`, run the script, then reference `/images/<slug>-640.webp` (and `.avif`) in the HTML.

## Deploy (Vercel)

1. Import the repository in Vercel (framework preset: Vite).
2. Set `VITE_REGISTER_FORM_URL` in Project Settings > Environment Variables (Production and Preview). Set `VITE_SITE_URL` too if you use a custom domain.
3. Deploy. Check the share preview with the Facebook Sharing Debugger after the first deploy.

`vercel.json` sets basic security headers on every response (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, a `Permissions-Policy` that turns off camera, microphone, location, payment, USB and Topics; Vercel adds HSTS itself) and cache headers: the hashed files in `/assets` are cached for a year, and the photos, drawings and background tiles for a day, then revalidated in the background for up to a week. Give a replaced photo a new file name if returning visitors must see it at once.

The build also writes `robots.txt` (allow all, with the sitemap's address) and a one-page `sitemap.xml`, both on the site URL (`VITE_SITE_URL`, else the Vercel production domain), from `vite.config.ts`: they need an absolute URL that is only known at build time, so they are not kept in `public/`. Redeploy after changing the domain. `404.html` is a second Vite entry: Vercel serves it with a 404 status for any path that has no file. It uses the home page's stylesheet (one shared CSS file, already cached for a visitor who came from the home page), carries `noindex`, and loads no script. `vite preview` does not serve it for unknown paths; open `/404.html` to see it locally.

## Decisions worth knowing

- **Zone split is illustrative.** The brief says where areas A, B and C are, but not how B and C are divided into B1/B2 and C1–C3. The 3D map shows a plausible split and the page says it is a sketch. Replace it in `src/scene/layout.ts` once the client sends a floor plan.
- **Photos.** Only photos without clearly identifiable visitors are used. The optimize script drops all EXIF metadata, because iPhone photos carry GPS coordinates.
- **3D accessibility.** The zone buttons are the real control and work with keyboard and screen readers; the canvas mirrors them. Without WebGL the map is replaced by a photo and the list still has every price. Drag only rotates horizontally (`touch-action: pan-y`), so the map never traps page scrolling on phones. The map renders on demand and stops when nothing moves.
- **Fonts.** Three handwritten faces, self-hosted (no request to Google Fonts), each with only the latin + vietnamese subsets (~113 KB in all): Dancing Script 700 for the title and short accents, Patrick Hand for headings and buttons, Mali 400/600 for reading text. Mali was picked for body text because it is the least stylised of the handwritten faces with Vietnamese support and has a real bold. Patrick Hand has a single weight, so headings stay at 400 rather than a browser-faked bold.
- **Decoration.** Garlands (bunting, paper chains, star strings, a ribbon with a bow) are drawn by `src/decor.ts` into empty `aria-hidden` `<div data-garland>` boxes, at the box's real pixel width so pennants keep their size on phones. Their loops are CSS only, run only while on screen, pause while the page is scrolling (their SVG pennants cannot move on the compositor, so each frame would repaint the ground behind them), and stop under `prefers-reduced-motion`. Without JavaScript the boxes stay empty. The hero is a small scrapbook pile: the main polaroid, a second snapshot tucked under its corner, a sticky note and ten drawings (three on phones, placed on the polaroid so they never depend on how the text wraps), stamped in after the entrance and nudged a few pixels by a mouse pointer (`src/hero-parallax.ts`; nothing on touch screens or under reduced motion). Every other section has line drawings in its corners and side margins: eight or more from 1400px wide, where the margins beside the content hold them; three to five below that, with a bottom padding grown to hold the bottom ones; three on phones. The tour shows its drawings only from 1400px wide, so they never sit on a room's text. They are stamped in with the section reveal, then sway or bob slowly, only while on screen (`setupDoodles` in `src/decor.ts`), and stand still under reduced motion. A Playwright test fails if any drawing lies over a line of text. Grounds alternate cream paper, pink and pink gingham, with a paper grain and a faint confetti of tiny stars, hearts and dots on the cream and pink ones. They are small opaque WebP tiles (`public/grounds`, about 4 KB each) rendered by `npm run grounds:render`, not inline SVG: the browser had to redraw the SVG grain filter for every screen tile while scrolling, which made scrolling stutter, while a bitmap tile is only copied. Edit the shapes and colours in `scripts/render-grounds.mjs` and run it again. Text on gingham sits on a paper sheet so its contrast does not depend on the squares. The sheets and note cards are pastel note papers (blush, butter, mint, baby blue; `note note--*` in the markup, tilt set by `--note-tilt`), with grain tiles from the same script. As one scrolls in, it turns a few degrees and settles at its tilt (a CSS scroll timeline, so no script; browsers without one show it at rest), and on screen it floats 4px up and down; both stop under reduced motion. The zone rows use their area's colour from the 3D map: pastel at rest, the map's own tile colour when selected. In the two-column sections (brands, benefits, register, the tour from 900px) the text column is centred vertically against the photo.
- **Motion.** The hero enters once on load (`src/hero-entrance.ts` plus the `enter-*` keyframes in `src/style.css`; the inline script in `index.html` decides whether it plays). Mouse-wheel scrolling glides (Lenis); touch and keyboard scrolling stay native, and in-page links glide to their section and move keyboard focus there like a native jump. The venue tour (`src/tour-stack.ts`) holds the screen and drops one polaroid per room onto a pile as you scroll; the script only sets two CSS variables per photo, and at rest (reduced motion, no script, a screen under 600px tall) the tour is a plain scrapbook grid with every room's text. The statement is centred and written in word by word as it is scrolled through (the word-highlight moment marks each word; `src/style.css` makes it appear), then a butter highlighter stroke sweeps under "Tân Định"; scrolling back runs it in reverse, and without the script the sentence shows whole with the stroke. The two-column blocks use a "photo slow, text fast" parallax (CSS scroll timelines, `translate` only, so it runs on the compositor with no script): from 720px wide, in brands, benefits and register, the photo frame trails the scroll and the text column leads it, so the two pass each other by 32vh while the block crosses the screen; everywhere, each framed photo also drifts 8% inside its frame (enlarged 20% so no edge shows). Requirements only gets the drift inside the frame, because its photo and cards share a 2x2 grid where opposite shifts would collide, and phones only get it too, because their single column would push text into photo. Note-paper text columns sit in a plain `.parallax` wrapper, since the notes' own animations already use `translate`, `rotate` and `transform`. Browsers without scroll timelines and reduced motion keep everything still. The 3D map plays a short intro the first time it is in view, and buttons, zone buttons and text links react to hover only on devices with a real pointer. Sections reveal their contents once as they scroll in (`src/reveal.ts`, marked with `data-reveal` in `index.html`): text rises, paper sheets and note cards are pressed down, photos uncover, drawings are stamped and garlands drop. It is kept short so reading never waits: about 0.6 s per element and at most 0.6 s of stagger in a section, it starts when a section's top passes 85% of the screen, and it never replays. Nothing is hidden until the script runs, a section already on screen or reached by keyboard focus is shown at once, and the hero, the tour and the statement keep their own motion instead (in the tour and the statement only the corner drawings are revealed). With `prefers-reduced-motion: reduce` everything is shown at rest and scrolling is not smoothed, and every motion ends at the normal style, so a failed script never hides content.
- **Design review exceptions.** The taste-skill checker flags a few things that are deliberate here: a 3D map on a venue page (the client chose it), the full street address (vendors need it to find the venue), the tilted hero polaroid (the client's scrapbook look), looping garlands, corner drawings and patterned grounds on a venue page (the client's party-decoration mood), section reveals on scroll (the client asked for them), and shader warnings that come from three.js itself. These are recorded as waivers in `.taste-skill/waivers.json` (local, not committed).
- **TypeScript 6, not 7.** `typescript-eslint` does not support TypeScript 7 yet.
- **Inspiration images.** The client's Mood&Tone references belong to other brands. They were used for style direction only; nothing from them is copied into the page.
