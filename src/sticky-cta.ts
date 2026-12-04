// Shows the floating register button on phones only after the hero buttons
// have scrolled away, and hides it again near the final register section,
// so there is never a duplicate button on screen.
export function setupStickyCta(sticky: HTMLElement, watched: Element[]): void {
  const visible = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sticky.dataset.visible = String(visible.size === 0);
  });
  for (const element of watched) observer.observe(element);
}
