// Zone ids shared by the HTML list and the 3D map. Prices and descriptions
// live only in index.html so the page stays crawlable and there is a single
// place to edit them.
export const ZONE_IDS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'] as const;

export type ZoneId = (typeof ZONE_IDS)[number];

export function isZoneId(value: string | undefined): value is ZoneId {
  return value !== undefined && (ZONE_IDS as readonly string[]).includes(value);
}
