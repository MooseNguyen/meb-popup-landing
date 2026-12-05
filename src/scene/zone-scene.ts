import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import type { ZoneId } from '../zones';
import {
  GLASS_WALL_Z,
  GROUND_SLAB,
  GROUND_Y,
  STAIRS,
  TREE_POSITION,
  UPPER_SLAB,
  UPPER_Y,
  ZONE_TILES,
  type Rect,
  type ZoneTile,
} from './layout';

// Thrown when WebGL exists but the GPU cannot compile the scene's shaders, so
// the caller can show the photo fallback instead of an empty canvas.
export class ZoneSceneUnsupportedError extends Error {
  constructor() {
    super('WebGL shaders failed to compile');
    this.name = 'ZoneSceneUnsupportedError';
  }
}

export type ZoneScene = {
  highlight(id: ZoneId | null): void;
  dispose(): void;
};

type Options = {
  reducedMotion: boolean;
  onSelect(id: ZoneId): void;
};

const COLORS = {
  paper: 0xfff7f2,
  plum: 0x4a2c3a,
  cherry: 0xc2264b,
  hover: 0xeeb9c6,
  trunk: 0x9b7a62,
  leaves: 0x7fa88b,
  glass: 0xbfdde6,
  area: { A: 0xf3c4cf, B: 0xf7e3a1, C: 0xcfe0d3 },
} as const;

const VIEW_HEIGHT = 14;
const CAMERA_TARGET = new THREE.Vector3(0, 2, 0.4);
const CAMERA_DISTANCE = 40;
const ELEVATION = THREE.MathUtils.degToRad(34);
const BASE_AZIMUTH = THREE.MathUtils.degToRad(32);
const AZIMUTH_LIMIT = THREE.MathUtils.degToRad(35);
const DRAG_SPEED = 0.008;
const TAP_TOLERANCE_PX = 6;
const TILE_HEIGHT = 0.16;
const SELECTED_LIFT = 0.22;
// Nudges the camera toward the side of the building the selected tile is on.
const NUDGE_PER_UNIT_X = THREE.MathUtils.degToRad(4.5);

// One-time intro when the map first comes into view: the upper floor drops
// into place while the tiles pop up one by one. Skipped under reduced motion.
const INTRO_DROP = 4;
const INTRO_DROP_MS = 800;
const INTRO_TILE_DELAY_MS = 200;
const INTRO_TILE_STAGGER_MS = 70;
const INTRO_TILE_MS = 450;
const INTRO_VISIBLE_RATIO = 0.4;

type TileEntry = {
  tile: ZoneTile;
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshToonMaterial>;
  label: CSS2DObject;
  baseY: number;
  lift: number;
};

export function createZoneScene(container: HTMLElement, options: Options): ZoneScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(COLORS.paper);
  let shaderFailed = false;
  renderer.debug.onShaderError = () => {
    shaderFailed = true;
  };
  container.append(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'zone-map__labels';
  labelRenderer.domElement.setAttribute('aria-hidden', 'true');
  container.append(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xf6d6de, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(6, 14, 8);
  scene.add(sun);

  // Shared resources, tracked so dispose() can free every GPU allocation.
  const gradientMap = createToonGradient();
  const disposables: Array<{ dispose(): void }> = [gradientMap];
  const toon = (color: number): THREE.MeshToonMaterial => {
    const material = new THREE.MeshToonMaterial({ color, gradientMap });
    disposables.push(material);
    return material;
  };
  const outlineMaterial = new THREE.LineBasicMaterial({ color: COLORS.plum });
  disposables.push(outlineMaterial);

  // Everything on the upper floor hangs from one group so the intro can drop it in.
  const upperFloor = new THREE.Group();
  scene.add(upperFloor);

  function addBlock(
    rect: Rect,
    y: number,
    height: number,
    material: THREE.Material,
    outlined = true,
    parent: THREE.Object3D = scene,
  ): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(rect.x2 - rect.x1, height, rect.z2 - rect.z1);
    disposables.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((rect.x1 + rect.x2) / 2, y + height / 2, (rect.z1 + rect.z2) / 2);
    if (outlined) {
      const edges = new THREE.EdgesGeometry(geometry);
      disposables.push(edges);
      mesh.add(new THREE.LineSegments(edges, outlineMaterial));
    }
    parent.add(mesh);
    return mesh;
  }

  // Building shell
  const paperMaterial = toon(COLORS.paper);
  addBlock(GROUND_SLAB, GROUND_Y - 0.35, 0.35, paperMaterial);
  addBlock(UPPER_SLAB, UPPER_Y - 0.3, 0.3, paperMaterial, true, upperFloor);
  addBlock({ x1: -4, x2: 4, z1: -6.2, z2: -6 }, GROUND_Y, 1.1, paperMaterial);
  addBlock({ x1: -4, x2: 4, z1: -6.2, z2: -6 }, UPPER_Y, 1.1, paperMaterial, true, upperFloor);
  addBlock({ x1: -4.2, x2: -4, z1: -6.2, z2: 7 }, GROUND_Y, 0.6, paperMaterial);

  const glassMaterial = new THREE.MeshBasicMaterial({ color: COLORS.glass, transparent: true, opacity: 0.45 });
  disposables.push(glassMaterial);
  addBlock({ x1: -2.4, x2: 4, z1: GLASS_WALL_Z - 0.05, z2: GLASS_WALL_Z + 0.05 }, GROUND_Y, 1.6, glassMaterial);

  for (const [x, z] of [
    [-3.85, -5.85],
    [3.85, -5.85],
    [-3.85, -1.15],
    [3.85, -1.15],
  ] as const) {
    addBlock({ x1: x - 0.12, x2: x + 0.12, z1: z - 0.12, z2: z + 0.12 }, GROUND_Y, UPPER_Y - 0.3, paperMaterial);
  }

  // Staircase from the courtyard up to the lounge
  const stepDepth = (STAIRS.zStart - STAIRS.zEnd) / STAIRS.steps;
  const stepRise = (UPPER_Y - 0.3) / STAIRS.steps;
  const stairMaterial = toon(0x9a9aa3);
  for (let i = 0; i < STAIRS.steps; i++) {
    const z2 = STAIRS.zStart - i * stepDepth;
    addBlock(
      { x1: STAIRS.x1, x2: STAIRS.x2, z1: z2 - stepDepth, z2 },
      GROUND_Y,
      stepRise * (i + 1),
      stairMaterial,
      i % 2 === 0,
    );
  }

  addTree(scene, toon(COLORS.trunk), toon(COLORS.leaves), disposables);

  // Interactive zone tiles
  const tiles: TileEntry[] = ZONE_TILES.map((tile) => {
    const material = toon(COLORS.area[tile.area]);
    const parent = tile.floorY === UPPER_Y ? upperFloor : scene;
    const mesh = addBlock(tile.rect, tile.floorY, TILE_HEIGHT, material, true, parent) as TileEntry['mesh'];
    mesh.userData.zoneId = tile.id;
    const markerX = tile.markerOffsetX ?? 0;
    addRack(mesh, markerX, outlineMaterial, disposables);

    const label = document.createElement('span');
    label.className = 'zone-label';
    label.textContent = tile.id;
    const labelObject = new CSS2DObject(label);
    labelObject.position.set(markerX, 1.5, 0);
    mesh.add(labelObject);

    return { tile, mesh, label: labelObject, baseY: mesh.position.y, lift: 0 };
  });
  const tileMeshes = tiles.map((entry) => entry.mesh);

  let disposed = false;
  let selectedId: ZoneId | null = null;
  let hoveredId: ZoneId | null = null;
  let azimuth = BASE_AZIMUTH;
  let targetAzimuth = BASE_AZIMUTH;

  // Intro state: 'waiting' holds the start pose until the map is in view.
  let intro: 'waiting' | 'running' | 'done' = options.reducedMotion ? 'done' : 'waiting';
  let introStart = 0;

  function applyIntro(elapsed: number): boolean {
    const drop = easeOutCubic(clamp01(elapsed / INTRO_DROP_MS));
    upperFloor.position.y = INTRO_DROP * (1 - drop);
    let running = drop < 1;
    tiles.forEach((entry, index) => {
      const start = INTRO_TILE_DELAY_MS + index * INTRO_TILE_STAGGER_MS;
      const progress = clamp01((elapsed - start) / INTRO_TILE_MS);
      // A zero scale makes the matrix singular, which breaks raycasting.
      entry.mesh.scale.setScalar(Math.max(easeOutBack(progress), 0.001));
      entry.label.visible = progress > 0.6;
      if (progress < 1) running = true;
    });
    return running;
  }

  if (intro === 'waiting') applyIntro(0);

  function placeCamera(): void {
    const horizontal = Math.cos(ELEVATION) * CAMERA_DISTANCE;
    camera.position.set(
      CAMERA_TARGET.x + Math.sin(azimuth) * horizontal,
      CAMERA_TARGET.y + Math.sin(ELEVATION) * CAMERA_DISTANCE,
      CAMERA_TARGET.z + Math.cos(azimuth) * horizontal,
    );
    camera.lookAt(CAMERA_TARGET);
  }

  function resize(): void {
    const { width, height } = container.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    const aspect = width / height;
    // Keep the whole building in frame on narrow (portrait) screens too.
    const viewHeight = aspect < 1 ? VIEW_HEIGHT / aspect : VIEW_HEIGHT;
    camera.left = (-viewHeight * aspect) / 2;
    camera.right = (viewHeight * aspect) / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    labelRenderer.setSize(width, height);
    requestRender();
  }

  function applyTileColors(): void {
    for (const { tile, mesh } of tiles) {
      const color =
        tile.id === selectedId ? COLORS.cherry : tile.id === hoveredId ? COLORS.hover : COLORS.area[tile.area];
      mesh.material.color.setHex(color);
      const label = mesh.children.find((child): child is CSS2DObject => child instanceof CSS2DObject);
      label?.element.classList.toggle('is-selected', tile.id === selectedId);
    }
  }

  // Render on demand: the loop only runs while something is still moving.
  let looping = false;
  let lastTime = 0;

  function step(time: number): void {
    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
    lastTime = time;
    const ease = options.reducedMotion ? 1 : 1 - Math.exp(-delta * 10);

    let moving = false;
    if (intro === 'running') {
      if (!introStart) introStart = time;
      if (applyIntro(time - introStart)) moving = true;
      else intro = 'done';
    }

    azimuth += (targetAzimuth - azimuth) * ease;
    if (Math.abs(targetAzimuth - azimuth) > 0.0005) moving = true;
    else azimuth = targetAzimuth;

    for (const entry of tiles) {
      const target = entry.tile.id === selectedId ? SELECTED_LIFT : 0;
      entry.lift += (target - entry.lift) * ease;
      if (Math.abs(target - entry.lift) > 0.001) moving = true;
      else entry.lift = target;
      entry.mesh.position.y = entry.baseY + entry.lift;
    }

    placeCamera();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);

    if (!moving) {
      renderer.setAnimationLoop(null);
      looping = false;
      lastTime = 0;
    }
  }

  function requestRender(): void {
    if (looping || disposed) return;
    looping = true;
    renderer.setAnimationLoop(step);
  }

  // Pointer handling: horizontal drag rotates, a tap selects. touch-action:
  // pan-y on the stage keeps vertical page scrolling working on phones.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragStartX = 0;
  let dragStartAzimuth = 0;
  let dragging = false;
  let movedTooFar = false;

  function zoneAt(event: PointerEvent): ZoneId | null {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(tileMeshes, false)[0];
    return (hit?.object.userData.zoneId as ZoneId | undefined) ?? null;
  }

  function onPointerDown(event: PointerEvent): void {
    dragging = true;
    movedTooFar = false;
    dragStartX = event.clientX;
    dragStartAzimuth = targetAzimuth;
    renderer.domElement.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent): void {
    if (dragging) {
      const dx = event.clientX - dragStartX;
      if (Math.abs(dx) > TAP_TOLERANCE_PX) movedTooFar = true;
      targetAzimuth = THREE.MathUtils.clamp(
        dragStartAzimuth - dx * DRAG_SPEED,
        BASE_AZIMUTH - AZIMUTH_LIMIT,
        BASE_AZIMUTH + AZIMUTH_LIMIT,
      );
      requestRender();
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const id = zoneAt(event);
    if (id !== hoveredId) {
      hoveredId = id;
      renderer.domElement.style.cursor = id ? 'pointer' : '';
      applyTileColors();
      requestRender();
    }
  }

  function onPointerUp(event: PointerEvent): void {
    if (!dragging) return;
    dragging = false;
    if (renderer.domElement.hasPointerCapture(event.pointerId)) {
      renderer.domElement.releasePointerCapture(event.pointerId);
    }
    if (movedTooFar) return;
    const id = zoneAt(event);
    if (id) options.onSelect(id);
  }

  function onPointerCancel(): void {
    dragging = false;
  }

  function onPointerLeave(): void {
    if (hoveredId === null) return;
    hoveredId = null;
    renderer.domElement.style.cursor = '';
    applyTileColors();
    requestRender();
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  const introObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      introObserver.disconnect();
      intro = 'running';
      requestRender();
    },
    { threshold: INTRO_VISIBLE_RATIO },
  );
  if (intro === 'waiting') introObserver.observe(container);

  placeCamera();
  resize();

  const scene3d: ZoneScene = {
    highlight(id) {
      selectedId = id;
      applyTileColors();
      const tile = tiles.find((entry) => entry.tile.id === id)?.tile;
      if (tile && !options.reducedMotion && !dragging) {
        const centerX = (tile.rect.x1 + tile.rect.x2) / 2;
        targetAzimuth = THREE.MathUtils.clamp(
          BASE_AZIMUTH + centerX * NUDGE_PER_UNIT_X,
          BASE_AZIMUTH - AZIMUTH_LIMIT,
          BASE_AZIMUTH + AZIMUTH_LIMIT,
        );
      }
      requestRender();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      introObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      for (const item of disposables) item.dispose();
      renderer.dispose();
      canvas.remove();
      labelRenderer.domElement.remove();
    },
  };

  // Shader errors surface on the first draw, so draw once before handing over.
  renderer.render(scene, camera);
  if (shaderFailed) {
    scene3d.dispose();
    throw new ZoneSceneUnsupportedError();
  }
  return scene3d;
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

// Overshoots a little before settling, so each tile "pops" into place.
function easeOutBack(t: number): number {
  const overshoot = 1.4;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
}

function createToonGradient(): THREE.DataTexture {
  const steps = new Uint8Array([150, 210, 255]);
  const texture = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

function addTree(
  scene: THREE.Scene,
  trunkMaterial: THREE.Material,
  leavesMaterial: THREE.Material,
  disposables: Array<{ dispose(): void }>,
): void {
  const trunk = new THREE.CylinderGeometry(0.14, 0.2, 5.2, 8);
  const canopy = new THREE.IcosahedronGeometry(1, 1);
  disposables.push(trunk, canopy);

  const tree = new THREE.Group();
  tree.position.set(TREE_POSITION.x, GROUND_Y, TREE_POSITION.z);
  const trunkMesh = new THREE.Mesh(trunk, trunkMaterial);
  trunkMesh.position.y = 2.6;
  tree.add(trunkMesh);

  for (const [x, y, z, scale] of [
    [0, 5.4, 0, 1.25],
    [0.9, 4.9, 0.3, 0.9],
    [-0.8, 5, -0.4, 0.95],
    [0.2, 4.6, -0.9, 0.8],
  ] as const) {
    const blob = new THREE.Mesh(canopy, leavesMaterial);
    blob.position.set(x, y, z);
    blob.scale.setScalar(scale);
    tree.add(blob);
  }
  scene.add(tree);
}

// A tiny clothes rack on each tile, a nod to "one slot = one rack".
function addRack(
  tile: THREE.Mesh,
  offsetX: number,
  material: THREE.LineBasicMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const w = 0.5;
  const h = 0.7;
  const points = [
    new THREE.Vector3(-w, 0, 0),
    new THREE.Vector3(-w, h, 0),
    new THREE.Vector3(w, 0, 0),
    new THREE.Vector3(w, h, 0),
    new THREE.Vector3(-w - 0.1, h, 0),
    new THREE.Vector3(w + 0.1, h, 0),
    new THREE.Vector3(-w - 0.2, 0, 0),
    new THREE.Vector3(-w + 0.2, 0, 0),
    new THREE.Vector3(w - 0.2, 0, 0),
    new THREE.Vector3(w + 0.2, 0, 0),
  ];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  disposables.push(geometry);
  const rack = new THREE.LineSegments(geometry, material);
  rack.position.set(offsetX, TILE_HEIGHT / 2, 0);
  tile.add(rack);
}
