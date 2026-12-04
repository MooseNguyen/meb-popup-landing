// The venue tour as a stack of polaroids. While the section holds the screen,
// scrolling drops each next photo onto the pile: it rises from below the
// screen, turning from a steep angle to its own resting tilt, and the text
// beside the pile switches to that room.
//
// At rest (reduced motion, no script, a screen under 600px tall) the CSS lays
// the polaroids out as a scrapbook grid with every text shown, so nothing here
// is needed to read the section. Only transform and opacity change per frame.

const LIVE_QUERY = '(min-height: 600px) and (prefers-reduced-motion: no-preference)';
// Extra scroll after the last drop, so the last room is read before the section leaves
const END_HOLD = 0.4;
// How far below its place a photo starts, as a share of the screen height
const DROP_FROM = 1.05;
// The angle a photo starts from, before it settles to its CSS tilt
const DROP_TURN_DEG = 16;
// A chapter's text shows once its photo has travelled this share of the way
const TEXT_AT = 0.6;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function setupTourStack(section: HTMLElement): void {
  const chapters = [...section.querySelectorAll<HTMLElement>('.tour__ch')];
  const photos = chapters.map((chapter) => chapter.querySelector<HTMLElement>('.tour__photo'));
  if (chapters.length < 2 || photos.some((photo) => !photo)) return;

  const live = matchMedia(LIVE_QUERY);
  let frame = 0;
  // The last state written: the scroll listener runs on the whole page, and away
  // from the tour the step is pinned at 0 or the end, so most frames write nothing
  let lastStep = -1;
  let lastHeight = 0;

  const render = (): void => {
    frame = 0;
    const rect = section.getBoundingClientRect();
    const travel = rect.height - window.innerHeight;
    const progress = travel > 0 ? clamp01(-rect.top / travel) : 0;
    // 0 at the first photo, chapters.length - 1 once the last one has landed
    const step = Math.min(progress * (chapters.length - 1 + END_HOLD), chapters.length - 1);
    if (step === lastStep && window.innerHeight === lastHeight) return;
    lastStep = step;
    lastHeight = window.innerHeight;

    let active = 0;
    photos.forEach((photo, index) => {
      if (!photo || index === 0) return;
      const t = clamp01(step - (index - 1));
      const eased = easeOutCubic(t);
      const sign = index % 2 === 0 ? -1 : 1;
      photo.style.setProperty('--drop-y', `${((1 - eased) * DROP_FROM * window.innerHeight).toFixed(1)}px`);
      photo.style.setProperty('--drop-turn', `${((1 - eased) * DROP_TURN_DEG * sign).toFixed(2)}deg`);
      if (t >= TEXT_AT) active = index;
    });
    chapters.forEach((chapter, index) => chapter.classList.toggle('is-on', index === active));
  };

  const requestRender = (): void => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const apply = (): void => {
    const isLive = live.matches;
    section.classList.toggle('is-live', isLive);
    if (isLive) {
      window.addEventListener('scroll', requestRender, { passive: true });
      window.addEventListener('resize', requestRender);
      render();
      return;
    }
    window.removeEventListener('scroll', requestRender);
    window.removeEventListener('resize', requestRender);
    lastStep = -1;
    for (const photo of photos) photo?.style.removeProperty('--drop-y');
    for (const photo of photos) photo?.style.removeProperty('--drop-turn');
    for (const chapter of chapters) chapter.classList.remove('is-on');
  };

  live.addEventListener('change', apply);
  apply();
  loadPhotosAhead(section);
}

// The photos lower in the pile wait below the screen until their turn, so lazy
// loading would leave them blank as they fly in. Load them all once the section
// is a screen away.
function loadPhotosAhead(section: HTMLElement): void {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      for (const image of section.querySelectorAll('img')) image.loading = 'eager';
      observer.disconnect();
    },
    { rootMargin: '100% 0px' },
  );
  observer.observe(section);
}
