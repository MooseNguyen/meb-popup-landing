import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Inertial wheel scrolling (Lenis). It still moves the native scroll position,
// so sticky sections, the scroll moments and the 3D map read it as usual. The
// keyboard keeps its own scrolling, and reduced motion gets no smoothing at all.
//
// Lenis runs only with a mouse or trackpad. It does not smooth touch, yet it
// still listens to touchstart/touchmove on the window as non-passive, so a phone
// has to wait for the main thread before every drag can scroll: on iOS that
// shows as a stutter while scrolling. Touch screens keep fully native scrolling.
const LERP = 0.1;
const WHEEL_QUERY = '(hover: hover) and (pointer: fine)';

export function setupSmoothScroll(): Lenis | null {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (!matchMedia(WHEEL_QUERY).matches) {
    glideToAnchors((target) => target.scrollIntoView({ behavior: 'smooth' }));
    return null;
  }
  const lenis = new Lenis({ lerp: LERP, autoRaf: true });
  glideToAnchors((target) => lenis.scrollTo(target));
  return lenis;
}

// In-page links (#khu-vuc, #dang-ky, the skip link) glide to their target.
// Lenis' own `anchors` option only scrolls; this also does what the browser
// does on a native jump: moves keyboard focus to the target, so the next Tab
// continues from there, and puts the hash in the address bar.
function glideToAnchors(scrollTo: (target: HTMLElement) => void): void {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    const id = link ? decodeURIComponent(link.hash.slice(1)) : '';
    const target = id ? document.getElementById(id) : null;
    if (!link || !target) return;

    event.preventDefault();
    if (!target.matches('a, button, input, select, textarea, [tabindex]')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    history.pushState(null, '', link.hash);
    scrollTo(target);
  });
}
