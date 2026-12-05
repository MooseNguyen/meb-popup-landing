// Party garlands hung across the sections: bunting, paper chains, star strings
// and a ribbon with a bow. They are pure decoration, so they are drawn here
// instead of in index.html: the markup only holds an empty, aria-hidden
// <div data-garland="kind">. Each garland is drawn in real pixels at the width
// of its box (so a pennant keeps its size on a phone and the count changes
// instead), redrawn when that width changes, and animated by CSS only while it
// is on screen. Without JavaScript the boxes stay empty and nothing else changes.
// The corner drawings and note cards (setupDoodles) share the same on-screen switch.

const SVG_NS = 'http://www.w3.org/2000/svg';
const REDRAW_THRESHOLD_PX = 24;

const GARLAND_KINDS = ['bunting', 'chain', 'stars', 'ribbon'] as const;
type GarlandKind = (typeof GARLAND_KINDS)[number];

// Fills come from CSS custom properties, so a section can recolour its garland.
const FILLS = ['var(--decor-1)', 'var(--decor-2)', 'var(--decor-3)', 'var(--decor-4)'];

interface Point {
  x: number;
  y: number;
}

// A string pinned at both ends, sagging in the middle (a quadratic curve).
class Sag {
  private readonly width: number;
  private readonly top: number;
  private readonly depth: number;

  constructor(width: number, top: number, depth: number) {
    this.width = width;
    this.top = top;
    this.depth = depth;
  }

  at(t: number): Point {
    const control = this.top + 2 * this.depth;
    return { x: t * this.width, y: (1 - t) ** 2 * this.top + 2 * (1 - t) * t * control + t ** 2 * this.top };
  }

  angleAt(t: number): number {
    const dy = 2 * (1 - t) * 2 * this.depth - 2 * t * 2 * this.depth;
    return (Math.atan2(dy, this.width) * 180) / Math.PI;
  }

  path(): string {
    return `M0 ${this.top} Q${this.width / 2} ${this.top + 2 * this.depth} ${this.width} ${this.top}`;
  }
}

function svgElement<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

// Evenly spread positions along the string, clear of the pins at both ends.
function spread(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 0.5) / count);
}

function string(sag: Sag): SVGPathElement {
  return svgElement('path', { d: sag.path(), class: 'garland__string' });
}

// Each hanging item sits in a group placed on the string; the inner group is the
// one CSS animates, turning around its top edge (where it hangs from).
function hang(parent: SVGElement, point: Point, angle: number, index: number): SVGGElement {
  const anchor = svgElement('g', {
    transform: `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
  });
  const swing = svgElement('g', { class: 'garland__item', style: `--i:${index}` });
  anchor.append(swing);
  parent.append(anchor);
  return swing;
}

function drawBunting(width: number): SVGSVGElement {
  const depth = Math.min(36, width * 0.05);
  const height = 8 + 2 * depth + 56;
  const svg = frame(width, height);
  const sag = new Sag(width, 8, depth);
  svg.append(string(sag));
  const count = Math.max(3, Math.round(width / 64));
  spread(count).forEach((t, i) => {
    const item = hang(svg, sag.at(t), sag.angleAt(t), i);
    item.append(
      svgElement('path', { d: 'M-20 0 L20 0 L0 46 Z', fill: FILLS[i % FILLS.length], class: 'garland__flag' }),
      svgElement('path', { d: 'M-13 4 L13 4 L0 34 Z', class: 'garland__stitch' }),
    );
  });
  return svg;
}

function drawChain(width: number): SVGSVGElement {
  const depth = Math.min(28, width * 0.04);
  const height = 8 + 2 * depth + 26;
  const svg = frame(width, height);
  const sag = new Sag(width, 12, depth);
  const count = Math.max(6, Math.round(width / 30));
  spread(count).forEach((t, i) => {
    const item = hang(svg, sag.at(t), sag.angleAt(t), i);
    const flat = i % 2 === 0;
    item.append(
      svgElement('ellipse', {
        cx: 0,
        cy: 0,
        rx: flat ? 19 : 7,
        ry: flat ? 10 : 12,
        fill: 'none',
        stroke: FILLS[i % FILLS.length],
        'stroke-width': 6,
        class: 'garland__link',
      }),
    );
  });
  return svg;
}

const STAR_DROPS = [28, 58, 40, 74, 24, 52, 66, 36];

function starPath(radius: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${points.join(' L')} Z`;
}

function drawStars(width: number): SVGSVGElement {
  const depth = Math.min(20, width * 0.03);
  const height = 8 + 2 * depth + Math.max(...STAR_DROPS) + 18;
  const svg = frame(width, height);
  const sag = new Sag(width, 8, depth);
  svg.append(string(sag));
  const count = Math.max(3, Math.round(width / 84));
  spread(count).forEach((t, i) => {
    const drop = STAR_DROPS[i % STAR_DROPS.length];
    // threads hang straight down, so the item is not turned to the string
    const item = hang(svg, sag.at(t), 0, i);
    item.append(
      svgElement('line', { x1: 0, y1: 0, x2: 0, y2: drop, class: 'garland__thread' }),
      svgElement('path', {
        d: starPath(i % 3 === 0 ? 14 : 11),
        transform: `translate(0 ${drop + 10})`,
        fill: FILLS[i % FILLS.length],
        class: 'garland__star',
      }),
    );
  });
  return svg;
}

// A ribbon waving across the box, tied with a bow in the middle.
function drawRibbon(width: number): SVGSVGElement {
  const height = 96;
  const svg = frame(width, height);
  const mid = width / 2;
  const wave = (offset: number): string => {
    const segments = Math.max(2, Math.round(width / 160));
    const step = width / segments;
    let d = `M0 ${30 + offset}`;
    for (let i = 0; i < segments; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      d += ` Q${(i + 0.5) * step} ${30 + offset + dir * 12} ${(i + 1) * step} ${30 + offset}`;
    }
    return d;
  };
  svg.append(svgElement('path', { d: wave(0), class: 'garland__ribbon' }));

  const bow = hang(svg, { x: mid, y: 30 }, 0, 0);
  bow.classList.add('garland__bow');
  bow.append(
    svgElement('path', {
      d: 'M-4 4 C-14 30 -22 46 -30 60 L-16 54 L-10 66 C-6 44 -2 24 4 6 Z',
      class: 'garland__bow-part',
    }),
    svgElement('path', { d: 'M4 4 C14 30 22 46 30 60 L16 54 L10 66 C6 44 2 24 -4 6 Z', class: 'garland__bow-part' }),
    svgElement('path', { d: 'M0 0 C-14 -22 -44 -20 -40 2 C-38 18 -14 12 0 0 Z', class: 'garland__bow-part' }),
    svgElement('path', { d: 'M0 0 C14 -22 44 -20 40 2 C38 18 14 12 0 0 Z', class: 'garland__bow-part' }),
    svgElement('ellipse', { cx: 0, cy: 0, rx: 8, ry: 7, class: 'garland__bow-knot' }),
  );
  return svg;
}

function frame(width: number, height: number): SVGSVGElement {
  return svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    'aria-hidden': 'true',
    focusable: 'false',
  });
}

const DRAW: Record<GarlandKind, (width: number) => SVGSVGElement> = {
  bunting: drawBunting,
  chain: drawChain,
  stars: drawStars,
  ribbon: drawRibbon,
};

function isGarlandKind(value: string | undefined): value is GarlandKind {
  return GARLAND_KINDS.some((kind) => kind === value);
}

export function setupGarlands(root: ParentNode = document): void {
  const boxes = [...root.querySelectorAll<HTMLElement>('[data-garland]')];
  if (boxes.length === 0) return;

  const drawnWidth = new WeakMap<HTMLElement, number>();
  const draw = (box: HTMLElement): void => {
    const kind = box.dataset.garland;
    const width = Math.round(box.clientWidth);
    if (!isGarlandKind(kind) || width === 0) return;
    const previous = drawnWidth.get(box);
    if (previous !== undefined && Math.abs(previous - width) < REDRAW_THRESHOLD_PX) return;
    drawnWidth.set(box, width);
    box.replaceChildren(DRAW[kind](width));
  };

  const resizer = new ResizeObserver((entries) => {
    for (const entry of entries) draw(entry.target as HTMLElement);
  });

  for (const box of boxes) {
    draw(box);
    resizer.observe(box);
  }
  runLoopsOnScreen(boxes);
  pauseLoopsWhileScrolling();
}

// While the page scrolls, html.is-scrolling holds the idle loops still until
// scrolling has stopped. A garland's pennants are shapes inside an SVG, which the
// browser cannot move on the GPU: every frame of their loop repaints the garland
// and the ground behind it. The drawings' sway and the notes' float stop too:
// smooth scrolling (Lenis) makes every scroll frame on the main thread, which
// should then do nothing else.
const SCROLL_SETTLE_MS = 150;

function pauseLoopsWhileScrolling(): void {
  const root = document.documentElement;
  let settle = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (settle === 0) root.classList.add('is-scrolling');
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        settle = 0;
        root.classList.remove('is-scrolling');
      }, SCROLL_SETTLE_MS);
    },
    { passive: true },
  );
}

// The line drawings in the corners and the pastel note cards are plain markup;
// this only lets their idle loops (sway, bob, float) run while they are on screen.
export function setupDoodles(root: ParentNode = document): void {
  runLoopsOnScreen([...root.querySelectorAll<HTMLElement>('.doodle, .note')]);
}

// CSS runs the decoration loops only on [data-decor-live], so offscreen ones cost nothing.
function runLoopsOnScreen(elements: HTMLElement[]): void {
  if (elements.length === 0) return;
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute('data-decor-live', entry.isIntersecting);
  });
  for (const element of elements) visibility.observe(element);
}
