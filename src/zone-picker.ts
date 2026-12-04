import { isZoneId, type ZoneId } from './zones';

export type ZonePicker = {
  select(id: ZoneId): void;
  onChange(listener: (id: ZoneId) => void): void;
};

// The button list is the source of truth for selection; the 3D map only
// mirrors it. Keyboard and screen-reader users never depend on the canvas.
export function createZonePicker(root: HTMLElement): ZonePicker {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-zone]'));
  const summary = root.querySelector<HTMLElement>('[data-zone-summary]');
  const listeners: Array<(id: ZoneId) => void> = [];

  function describe(button: HTMLButtonElement): string {
    const where = button.querySelector('.zone__where')?.textContent ?? '';
    const price = button.querySelector('.zone__price')?.textContent ?? '';
    return `Đã chọn ${button.dataset.zone}: ${where}, ${price}`;
  }

  function select(id: ZoneId): void {
    let selected: HTMLButtonElement | undefined;
    for (const button of buttons) {
      const isSelected = button.dataset.zone === id;
      button.setAttribute('aria-pressed', String(isSelected));
      if (isSelected) selected = button;
    }
    if (summary && selected) summary.textContent = describe(selected);
    for (const listener of listeners) listener(id);
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (isZoneId(button.dataset.zone)) select(button.dataset.zone);
    });
  }

  return {
    select,
    onChange(listener) {
      listeners.push(listener);
    },
  };
}
