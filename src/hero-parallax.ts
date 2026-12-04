// The hero's drawings, snapshot and note drift a few pixels with the pointer, as
// if pinned at different heights above the page. This only writes the pointer's
// position over the hero (-1 to 1 on each axis) into --hero-x and --hero-y, once
// a frame at most; CSS decides how far each piece moves and eases it back when
// the pointer leaves. Touch screens, pens and reduced motion get nothing.

const LIVE_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export function setupHeroParallax(hero: HTMLElement): void {
  if (!matchMedia(LIVE_QUERY).matches) return;

  let frame = 0;
  let x = 0;
  let y = 0;

  const write = (): void => {
    frame = 0;
    hero.style.setProperty('--hero-x', x.toFixed(3));
    hero.style.setProperty('--hero-y', y.toFixed(3));
  };

  const schedule = (): void => {
    if (frame === 0) frame = requestAnimationFrame(write);
  };

  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = hero.getBoundingClientRect();
    x = ((event.clientX - box.left) / box.width) * 2 - 1;
    y = ((event.clientY - box.top) / box.height) * 2 - 1;
    schedule();
  });

  hero.addEventListener('pointerleave', () => {
    x = 0;
    y = 0;
    schedule();
  });
}
