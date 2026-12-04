// Sections reveal their contents once, as they scroll into view: headings and
// text rise, paper sheets and note cards are pressed down onto the page, photos
// uncover, drawings are stamped and garlands drop in. The markup says which
// element does what (data-reveal="rise|stick|photo|stamp|drop" inside a
// [data-reveal-section]); this file only decides when, and in which order.
//
// Nothing is hidden until this runs (CSS hides only under html.reveal-ready),
// so without JavaScript, or under reduced motion, the page reads as it is.

const STAGGER_MS = 60;
// The last items of a long section wait no more than this, so reading never waits long
const MAX_DELAY_MS = 600;
// A section reveals once its top passes this share of the screen height
const REVEAL_LINE = 0.85;

export function setupReveal(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sections = [...document.querySelectorAll<HTMLElement>('[data-reveal-section]')];
  if (sections.length === 0) return;

  for (const section of sections) {
    section.querySelectorAll<HTMLElement>('[data-reveal]').forEach((element, index) => {
      element.style.setProperty('--reveal-delay', `${Math.min(index * STAGGER_MS, MAX_DELAY_MS)}ms`);
    });
  }

  const reveal = (section: HTMLElement, instant: boolean): void => {
    if (section.classList.contains('is-revealed')) return;
    section.classList.toggle('is-instant', instant);
    section.classList.add('is-revealed');
    observer.unobserve(section);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) reveal(entry.target as HTMLElement, false);
      }
    },
    { rootMargin: `0px 0px -${Math.round((1 - REVEAL_LINE) * 100)}% 0px` },
  );

  for (const section of sections) {
    // Already on screen when this runs (the visitor scrolled during a slow load,
    // a restored scroll position): shown at once, so its text does not blink out
    // and back in.
    const { top, bottom } = section.getBoundingClientRect();
    if (top < window.innerHeight * REVEAL_LINE && bottom > 0) {
      reveal(section, true);
      continue;
    }
    observer.observe(section);
    // Keyboard focus may land in a section before it is in view: show it at once,
    // so focus never sits on an element that is still transparent.
    section.addEventListener('focusin', () => reveal(section, true), { once: true });
  }

  document.documentElement.classList.add('reveal-ready');
}
