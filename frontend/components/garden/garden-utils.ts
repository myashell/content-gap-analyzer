/** Top-down 2D garden layout helpers */

export type BedPosition = { x: number; y: number };
export type BedPositions = Record<string, BedPosition>;

export const GARDEN = {
  viewW: 840,
  viewH: 640,
  centerX: 420,
  centerY: 320,
  tileSize: 32,
  bedW: 160,
  bedH: 110,
  margin: 48,
};

export const PALETTE = {
  grassLight: "#8fd474",
  grassMid: "#7bc96a",
  grassDark: "#68b85a",
  pathLight: "#e8e0d4",
  pathMid: "#d4ccc0",
  pathDark: "#b8b0a4",
  waterLight: "#7ec8f0",
  waterMid: "#5ab4e8",
  waterDark: "#3a9fd8",
  waterRipple: "#a8ddf8",
  woodLight: "#c4a574",
  woodMid: "#a8844f",
  woodDark: "#7a5c32",
  soil: "#6b4f2a",
  soilLight: "#8b6914",
  fence: "#f5f0e8",
  fencePost: "#e0d8cc",
  bush: "#5aab6a",
};

/** Bed anchor positions — tight 3×3 ring around central fountain */
export const BED_SLOTS: { x: number; y: number }[] = [
  { x: 260, y: 150 },
  { x: 420, y: 150 },
  { x: 580, y: 150 },
  { x: 260, y: 320 },
  { x: 580, y: 320 },
  { x: 260, y: 490 },
  { x: 420, y: 490 },
  { x: 580, y: 490 },
];

export function flowerGrid(count: number): { dx: number; dy: number }[] {
  if (count === 0) return [];
  const cols = Math.max(2, Math.ceil(Math.sqrt(count)));
  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    out.push({
      dx: (col - (cols - 1) / 2) * 15,
      dy: (row - (Math.ceil(count / cols) - 1) / 2) * 13,
    });
  }
  return out;
}

export function getBedCenter(slotIndex: number, positions?: BedPositions, gardenNames?: string[]) {
  if (positions && gardenNames?.[slotIndex]) {
    const name = gardenNames[slotIndex];
    if (positions[name]) return positions[name];
  }
  const slot = BED_SLOTS[slotIndex % BED_SLOTS.length];
  return { x: slot.x, y: slot.y };
}

export function defaultBedPosition(index: number): BedPosition {
  const slot = BED_SLOTS[index % BED_SLOTS.length];
  return { x: slot.x, y: slot.y };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function clampBedPosition(x: number, y: number): BedPosition {
  const halfW = GARDEN.bedW / 2;
  const halfH = GARDEN.bedH / 2;
  const pad = GARDEN.margin;
  return {
    x: clamp(x, pad + halfW, GARDEN.viewW - pad - halfW),
    y: clamp(y, pad + halfH, GARDEN.viewH - pad - halfH),
  };
}

export function mergeBedPositions(
  garden: { name: string }[],
  existing: BedPositions
): BedPositions {
  const next = { ...existing };
  garden.forEach((bed, i) => {
    if (!next[bed.name]) {
      next[bed.name] = defaultBedPosition(i);
    }
  });
  return Object.fromEntries(
    Object.entries(next).filter(([name]) => garden.some((bed) => bed.name === name))
  );
}
