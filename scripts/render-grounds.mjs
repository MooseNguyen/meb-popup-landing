// Renders the page grounds (paper grain, confetti, gingham) into small WebP
// tiles in public/grounds, which src/style.css repeats.
//
// Usage: npm run grounds:render
//
// Why bitmaps: the same patterns as inline SVG had to be drawn again for every
// screen tile the browser rasters while scrolling (the grain is an SVG noise
// filter), which made scrolling stutter. A bitmap tile is only copied.
// Each tile is one opaque 160px square, rendered at 2x for sharp screens, that
// already holds its ground colour, so a ground is a single background layer.
// Edit the shapes or colours here and run the script again; the output files
// are committed. Quality stays high: below about 90 WebP smooths the grain away.
import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const TILE = 160; // CSS pixels; gingham squares (32px) and the confetti both repeat in it
const SCALE = 2;
const OUTPUT_DIR = resolve('public/grounds');

const COLORS = {
  cream: '#f9eedf',
  pink: '#f6d6de',
  paper: '#fffaf4',
  pinkDeep: '#eeb9c6',
  babyBlue: '#a9cbe8',
  gold: '#e8c76f',
  cherry: '#c2264b',
  mint: '#9cc5a1',
};

// Paper grain: fine plum-tinted noise at 14% opacity, seamless across tiles
const GRAIN = `
  <filter id="grain" filterUnits="userSpaceOnUse" x="0" y="0" width="${TILE}" height="${TILE}">
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 .29  0 0 0 0 .17  0 0 0 0 .23  0 0 0 .14 0"/>
  </filter>
  <rect width="${TILE}" height="${TILE}" filter="url(#grain)"/>`;

const star = (x, y, s, fill, r) =>
  `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0-6 1.8-1.9 6.3-1.9 2.7 1 4 5.6 0 3-4 5.6-2.7 1-6.3-1.9-1.8-1.9Z" fill="${fill}"/>`;
const heart = (x, y, s, fill, r) =>
  `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 5-5-.5C-7.5-3-6-6.5-3-6.5-1.6-6.5-.5-5.6 0-4.5.5-5.6 1.6-6.5 3-6.5 6-6.5 7.5-3 5-.5Z" fill="${fill}"/>`;
const sparkle = (x, y, s, fill) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6C.4-1.6 1.6-.4 6 0 1.6.4.4 1.6 0 6-.4 1.6-1.6.4-6 0-1.6-.4-.4-1.6 0-6Z" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

// Faint pastel confetti on the cream page, faint white on the pink grounds
const CONFETTI_CREAM = `<g opacity=".55">
  ${star(22, 26, 1, COLORS.pinkDeep, -10)}${heart(98, 18, 0.9, COLORS.babyBlue, 12)}${sparkle(140, 70, 1, COLORS.gold)}
  ${dot(60, 70, 2.2, COLORS.cherry)}${heart(30, 110, 0.8, COLORS.pinkDeep, -14)}${star(112, 124, 0.85, COLORS.babyBlue, 18)}
  ${sparkle(70, 146, 0.8, COLORS.pinkDeep)}${dot(150, 150, 2, COLORS.mint)}${dot(8, 62, 1.8, COLORS.gold)}${dot(118, 84, 1.6, COLORS.pinkDeep)}
</g>`;
const CONFETTI_PINK = `<g opacity=".7" fill="${COLORS.paper}">
  ${dot(20, 20, 2.6, COLORS.paper)}${star(100, 30, 0.9, COLORS.paper, 10)}${dot(60, 80, 2.2, COLORS.paper)}
  ${sparkle(140, 96, 0.9, COLORS.paper)}${dot(30, 130, 2, COLORS.paper)}${heart(110, 140, 0.8, COLORS.paper, -10)}${dot(150, 10, 1.6, COLORS.paper)}
</g>`;

// Pink gingham: half-transparent stripes 16px wide every 32px, both ways
const stripes = (vertical) =>
  Array.from({ length: TILE / 32 }, (_, i) =>
    vertical
      ? `<rect x="${i * 32}" width="16" height="${TILE}"/>`
      : `<rect y="${i * 32}" width="${TILE}" height="16"/>`,
  ).join('');
const GINGHAM = `<g fill="rgb(238 185 198)" fill-opacity=".55">${stripes(true)}</g>
  <g fill="rgb(238 185 198)" fill-opacity=".55">${stripes(false)}</g>`;

const GROUNDS = {
  cream: [COLORS.cream, CONFETTI_CREAM],
  pink: [COLORS.pink, CONFETTI_PINK],
  gingham: [COLORS.cream, GINGHAM],
  paper: [COLORS.paper, ''],
  // Pastel note papers for the cards (sheets, note cards, zone rows)
  'note-blush': ['#fde4ea', ''],
  'note-butter': ['#fdf0c4', ''],
  'note-mint': ['#dcefe0', ''],
  'note-blue': ['#dfeaf7', ''],
};

await mkdir(OUTPUT_DIR, { recursive: true });
for (const [name, [color, pattern]] of Object.entries(GROUNDS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE * SCALE}" height="${TILE * SCALE}" viewBox="0 0 ${TILE} ${TILE}">
    <rect width="${TILE}" height="${TILE}" fill="${color}"/>${pattern}${GRAIN}</svg>`;
  const file = join(OUTPUT_DIR, `${name}.webp`);
  await sharp(Buffer.from(svg)).webp({ quality: 90, effort: 6 }).toFile(file);
  console.log(`${file}: ${((await stat(file)).size / 1024).toFixed(1)} KB`);
}
