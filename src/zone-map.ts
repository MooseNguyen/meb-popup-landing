import type { ZonePicker } from './zone-picker';
import type { ZoneId } from './zones';

type MapState = 'idle' | 'loading' | 'ready' | 'error' | 'fallback';

const FALLBACK_IMAGE = {
  src: '/images/zone-a2-from-above-640.webp',
  alt: 'Sân giếng trời của Daynee nhìn từ trên lầu xuống',
};

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

// Loads the three.js chunk only when the map is about to scroll into view,
// so the text and the register button never wait for 3D.
export function setupZoneMap(root: HTMLElement, picker: ZonePicker): void {
  const stage = root.querySelector<HTMLElement>('.zone-map__stage');
  const status = root.querySelector<HTMLElement>('.zone-map__status');
  const retry = root.querySelector<HTMLButtonElement>('.zone-map__retry');
  if (!stage || !status || !retry) return;

  let currentZone: ZoneId | null = null;
  let highlight: ((id: ZoneId | null) => void) | null = null;
  picker.onChange((id) => {
    currentZone = id;
    highlight?.(id);
  });

  function setState(state: MapState, message = ''): void {
    root.dataset.state = state;
    status!.textContent = message;
    retry!.hidden = state !== 'error';
  }

  function showFallback(): void {
    const img = document.createElement('img');
    img.src = FALLBACK_IMAGE.src;
    img.alt = FALLBACK_IMAGE.alt;
    img.loading = 'lazy';
    stage!.replaceChildren(img);
    stage!.removeAttribute('role');
    stage!.removeAttribute('aria-label');
    setState(
      'fallback',
      'Trình duyệt này không hiển thị được sơ đồ 3D. Danh sách khu bên dưới vẫn có đủ vị trí và giá.',
    );
  }

  async function load(): Promise<void> {
    if (!hasWebGL()) {
      showFallback();
      return;
    }
    setState('loading', 'Đang dựng sơ đồ…');
    try {
      const { createZoneScene, ZoneSceneUnsupportedError } = await import('./scene/zone-scene');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let scene;
      try {
        scene = createZoneScene(stage!, {
          reducedMotion,
          onSelect: (id) => picker.select(id),
        });
      } catch (error) {
        if (error instanceof ZoneSceneUnsupportedError) {
          showFallback();
          return;
        }
        throw error;
      }
      highlight = scene.highlight;
      scene.highlight(currentZone);
      setState('ready');
    } catch (error) {
      console.error('Zone map failed to load', error);
      setState('error', 'Không tải được sơ đồ 3D. Kiểm tra kết nối mạng rồi thử lại.');
    }
  }

  retry.addEventListener('click', () => void load());

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void load();
      }
    },
    { rootMargin: '300px 0px' },
  );
  observer.observe(root);
}
