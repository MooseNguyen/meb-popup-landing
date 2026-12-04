const LINE_STAGGER_MS = 80;

// Splits the hero h1 into word masks so each line rises in turn, then puts the
// original nodes back once the entrance is over. Runs only when the inline head
// script marked the page with .m-enter (it skips reduced motion), and gives up
// if its 700 ms fallback already showed the heading, so a slow module load never
// replays the entrance on a heading the visitor is already reading.
export function playHeroEntrance(title: HTMLElement): void {
  const root = document.documentElement;
  if (!root.classList.contains('m-enter') || root.classList.contains('m-enter-done')) return;

  const original = [...title.childNodes].map((node) => node.cloneNode(true));
  const inners = splitWords(title);
  staggerByLine(title);
  title.classList.add('is-split');

  const animations = inners.flatMap((inner) => inner.getAnimations());
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    title.replaceChildren(...original);
  });
}

function splitWords(element: Element): HTMLElement[] {
  const inners: HTMLElement[] = [];
  for (const node of [...element.childNodes]) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      inners.push(...splitWords(node as Element));
      continue;
    }
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;

    const fragment = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        fragment.append(part);
        continue;
      }
      const mask = document.createElement('span');
      mask.className = 'word';
      const inner = document.createElement('span');
      inner.textContent = part;
      mask.append(inner);
      fragment.append(mask);
      inners.push(inner);
    }
    node.replaceWith(fragment);
  }
  return inners;
}

// Words that share a visual line rise together; each next line starts a beat later.
function staggerByLine(title: HTMLElement): void {
  const masks = [...title.querySelectorAll<HTMLElement>('.word')];
  const lineTops: number[] = [];
  for (const mask of masks) {
    const top = Math.round(mask.getBoundingClientRect().top);
    let line = lineTops.findIndex((known) => Math.abs(known - top) < 4);
    if (line === -1) line = lineTops.push(top) - 1;
    mask.style.setProperty('--delay', `${line * LINE_STAGGER_MS}ms`);
  }
}
