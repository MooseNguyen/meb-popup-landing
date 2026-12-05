import type { ZoneId } from '../zones';

// Stylised layout of Daynee, in metres-ish units. x runs across the shop
// front, z runs from the back of the house (negative) to the street (positive).
//
// Based on the client's slides: A1 is the glass room at the front, A2 the
// courtyard with the big tree and the staircase, B the inner hall at the back,
// C the upstairs lounge. How B and C are split into B1/B2 and C1–C3 is NOT in
// the brief: the split below is illustrative and the page says so.

export type Rect = { x1: number; x2: number; z1: number; z2: number };

export type ZoneTile = {
  id: ZoneId;
  area: 'A' | 'B' | 'C';
  rect: Rect;
  floorY: number;
  // Shifts the label and rack along x from the tile centre, so labels on
  // tiles that sit close together on screen do not overlap.
  markerOffsetX?: number;
};

export const GROUND_Y = 0;
export const UPPER_Y = 4.5;

export const GROUND_SLAB: Rect = { x1: -4, x2: 4, z1: -6, z2: 7 };
export const UPPER_SLAB: Rect = { x1: -4, x2: 4, z1: -6, z2: -1 };

export const ZONE_TILES: ZoneTile[] = [
  { id: 'A1', area: 'A', floorY: GROUND_Y, rect: { x1: -3.7, x2: 3.7, z1: 4.4, z2: 6.7 } },
  { id: 'A2', area: 'A', floorY: GROUND_Y, rect: { x1: -2.4, x2: 3.7, z1: -0.6, z2: 3.6 } },
  { id: 'B1', area: 'B', floorY: GROUND_Y, rect: { x1: -3.7, x2: -0.15, z1: -5.7, z2: -1.4 } },
  { id: 'B2', area: 'B', floorY: GROUND_Y, rect: { x1: 0.15, x2: 3.7, z1: -5.7, z2: -1.4 } },
  // Upstairs strips run the full width of the floor, back (C1) to front (C3).
  { id: 'C1', area: 'C', floorY: UPPER_Y, rect: { x1: -3.7, x2: 3.7, z1: -5.7, z2: -4.37 }, markerOffsetX: 2 },
  { id: 'C2', area: 'C', floorY: UPPER_Y, rect: { x1: -3.7, x2: 3.7, z1: -4.17, z2: -2.83 } },
  { id: 'C3', area: 'C', floorY: UPPER_Y, rect: { x1: -3.7, x2: 3.7, z1: -2.63, z2: -1.3 }, markerOffsetX: -2 },
];

export const TREE_POSITION = { x: -1.6, z: 1.4 };

export const STAIRS = { x1: -3.9, x2: -2.7, zStart: 3.4, zEnd: -1, steps: 10 };

export const GLASS_WALL_Z = 4.1;
