// Converts the client's raw venue photos into web-ready AVIF/WebP files.
//
// Usage: node scripts/optimize-images.mjs "<path to the 'Space raw' folder>"
//
// - Applies EXIF orientation, then drops ALL metadata (iPhone photos carry GPS).
// - Only photos without clearly identifiable faces are listed in PHOTOS.
// - Output goes to public/images and is committed; the raw files are not.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PHOTOS = [
  { source: 'IMG_6857.JPG', slug: 'zone-a1-room' },
  { source: 'IMG_6939.PNG', slug: 'zone-a1-aquarium' },
  { source: 'IMG_6839.JPG', slug: 'zone-a2-courtyard' },
  { source: 'IMG_7652.PNG', slug: 'zone-a2-from-above' },
  { source: 'IMG_6941.PNG', slug: 'zone-a2-entrance' },
  { source: 'IMG_6848.JPG', slug: 'zone-b-hall' },
  { source: 'IMG_6847.JPG', slug: 'zone-b-hall-wide' },
  { source: 'IMG_6946.PNG', slug: 'zone-c-lounge' },
  { source: 'IMG_7666.PNG', slug: 'zone-c-stairs' },
  { source: 'IMG_6852.JPG', slug: 'venue-vines' },
];

const WIDTHS = [640, 1280];
const OUTPUT_DIR = resolve('public/images');
const OG_SOURCE = 'IMG_6852.JPG';

async function optimizePhoto(inputDir, { source, slug }) {
  const input = join(inputDir, source);
  if (!existsSync(input)) throw new Error(`Missing source photo: ${source}`);

  for (const width of WIDTHS) {
    const base = sharp(input).rotate().resize({ width, withoutEnlargement: true });
    await base
      .clone()
      .avif({ quality: 55 })
      .toFile(join(OUTPUT_DIR, `${slug}-${width}.avif`));
    await base
      .clone()
      .webp({ quality: 75 })
      .toFile(join(OUTPUT_DIR, `${slug}-${width}.webp`));
  }
  const { width, height } = await sharp(input)
    .rotate()
    .resize({ width: WIDTHS[0] })
    .toBuffer({ resolveWithObject: true })
    .then((r) => r.info);
  return { slug, ratio: `${width} / ${height}` };
}

async function buildOgImage(inputDir) {
  const overlay = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <rect x="640" y="0" width="560" height="630" fill="#F6D6DE"/>
      <text x="690" y="250" font-family="Arial, sans-serif" font-size="30" fill="#4A2C3A">Meb club tuyển brand</text>
      <text x="690" y="330" font-family="Georgia, serif" font-size="64" font-style="italic" fill="#C2264B">The Holiday Edit</text>
      <text x="690" y="400" font-family="Arial, sans-serif" font-size="28" fill="#4A2C3A">15 – 17.01.2027 · Daynee Coffee &amp; Bar</text>
    </svg>`);
  const photo = await sharp(join(inputDir, OG_SOURCE)).rotate().resize(640, 630, { fit: 'cover' }).toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#F6D6DE' } })
    .composite([
      { input: photo, left: 0, top: 0 },
      { input: overlay, left: 0, top: 0 },
    ])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(resolve('public/og-image.jpg'));
}

async function main() {
  const inputDir = process.argv[2];
  if (!inputDir) {
    console.error('Usage: node scripts/optimize-images.mjs "<path to Space raw folder>"');
    process.exit(1);
  }
  await mkdir(OUTPUT_DIR, { recursive: true });
  const results = [];
  for (const photo of PHOTOS) results.push(await optimizePhoto(inputDir, photo));
  await buildOgImage(inputDir);
  console.table(results);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
