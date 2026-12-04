import './style.css';
import { setupDoodles, setupGarlands } from './decor';
import { playHeroEntrance } from './hero-entrance';
import { setupHeroParallax } from './hero-parallax';
import { setupReveal } from './reveal';
import { createZonePicker } from './zone-picker';
import { setupZoneMap } from './zone-map';
import { setupSmoothScroll } from './smooth-scroll';
import { setupStickyCta } from './sticky-cta';
import { setupTourStack } from './tour-stack';

// Vendored, unbundled taste-skill moments (MIT, see public/vendor/taste-moments).
// Running the loader mounts every [data-moment] section. Each moment rests in
// its finished, readable state when this fails or under reduced motion.
const MOMENTS_URL = '/vendor/taste-moments/moments.js';

const heroTitle = document.querySelector<HTMLElement>('.hero__title');
if (heroTitle) {
  playHeroEntrance(heroTitle);
}

const hero = document.querySelector<HTMLElement>('.hero');
if (hero) {
  setupHeroParallax(hero);
}

setupGarlands();
setupDoodles();
setupSmoothScroll();
setupReveal();

const tour = document.querySelector<HTMLElement>('[data-tour]');
if (tour) {
  setupTourStack(tour);
}

const zoneList = document.querySelector<HTMLElement>('.zone-list');
const zoneMap = document.querySelector<HTMLElement>('.zone-map');
if (zoneList && zoneMap) {
  setupZoneMap(zoneMap, createZonePicker(zoneList));
}

const sticky = document.querySelector<HTMLElement>('.sticky-cta');
const heroActions = document.querySelector('.hero__actions');
const register = document.querySelector('.register');
if (sticky && heroActions && register) {
  setupStickyCta(sticky, [heroActions, register]);
}

// Loaded with a script tag, not import(): Vite refuses to import files from
// public/ through the module graph, and these must stay unbundled plain files.
if (document.querySelector('[data-moment]')) {
  const script = document.createElement('script');
  script.type = 'module';
  script.src = MOMENTS_URL;
  script.addEventListener('error', () => {
    console.warn('Scroll moments did not load; the sections stay static.');
  });
  document.head.append(script);
}
