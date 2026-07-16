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

/** Full garden bed box — flowers can move anywhere inside the wooden frame */
export const BED_BOX = {
  x: 0,
  y: 0,
  w: GARDEN.bedW,
  h: GARDEN.bedH,
};

/** Margin from bed edge — keeps blooms inside the wooden frame */
const FLOWER_EDGE_MARGIN = 6;

/** Plantable soil inset inside the wooden bed frame */
export const BED_SOIL = {
  x: 6,
  y: 6,
  w: GARDEN.bedW - 12,
  h: GARDEN.bedH - 12,
  pad: 5,
};

/** Distinct flower colors — one hue per garden bed */
export const FLOWER_PALETTE = [
  { petal: "#ff5c9a", center: "#ffd93d", leaf: "#2f9e5f" },
  { petal: "#ff9f43", center: "#fff3b0", leaf: "#3d9a5c" },
  { petal: "#5b8cff", center: "#ffe566", leaf: "#2d8a4e" },
  { petal: "#b06cff", center: "#ffd95a", leaf: "#40916c" },
  { petal: "#ff6b6b", center: "#fff9c4", leaf: "#52b788" },
  { petal: "#2ec4b6", center: "#ffd93d", leaf: "#1b7f5e" },
  { petal: "#ffd166", center: "#f77f00", leaf: "#3d9a5c" },
  { petal: "#f72585", center: "#ffe566", leaf: "#2d6a4f" },
];

export function flowerColorsForBed(index: number) {
  return FLOWER_PALETTE[index % FLOWER_PALETTE.length];
}

/** Unscaled flower footprint — matches PixelFlower SVG bounds */
export const FLOWER_FOOTPRINT = {
  halfW: 18,
  halfTop: 27,
  halfBottom: 15,
};

export function getFlowerBounds(_scale: number) {
  return {
    minX: BED_BOX.x + FLOWER_EDGE_MARGIN,
    maxX: BED_BOX.x + BED_BOX.w - FLOWER_EDGE_MARGIN,
    minY: BED_BOX.y + FLOWER_EDGE_MARGIN,
    maxY: BED_BOX.y + BED_BOX.h - FLOWER_EDGE_MARGIN,
  };
}

export function flowerScaleForCount(count: number): number {
  if (count <= 1) return 0.98;
  if (count <= 3) return 0.88;
  if (count <= 6) return 0.8;
  if (count <= 9) return 0.72;
  if (count <= 12) return 0.64;
  return 0.58;
}

function flowerColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  return 4;
}

export function flowerGrid(
  count: number,
  scale = flowerScaleForCount(count)
): { dx: number; dy: number }[] {
  if (count === 0) return [];

  const cols = flowerColumns(count);
  const rows = Math.ceil(count / cols);
  const center = flowerBedCenter();
  const centerX = center.x;
  const centerY = center.y;
  const { minX, maxX, minY, maxY } = getFlowerBounds(scale);

  const availW = Math.max(0, maxX - minX);
  const availH = Math.max(0, maxY - minY);
  const spacingX = cols > 1 ? Math.min(20, availW / (cols - 1)) : 0;
  const spacingY = rows > 1 ? Math.min(18, availH / (rows - 1)) : 0;

  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = clamp(centerX + (col - (cols - 1) / 2) * spacingX, minX, maxX);
    const y = clamp(centerY + (row - (rows - 1) / 2) * spacingY, minY, maxY);
    out.push({ dx: x - centerX, dy: y - centerY });
  }
  return out;
}

export function flowerBedCenter(): { x: number; y: number } {
  return {
    x: BED_BOX.x + BED_BOX.w / 2,
    y: BED_BOX.y + BED_BOX.h / 2,
  };
}

/** @deprecated use flowerBedCenter */
export function flowerSoilCenter(): { x: number; y: number } {
  return flowerBedCenter();
}

export type FlowerPositions = Record<string, BedPosition>;

export function clampFlowerPosition(x: number, y: number, scale: number): BedPosition {
  const { minX, maxX, minY, maxY } = getFlowerBounds(scale);
  return {
    x: clamp(x, minX, maxX),
    y: clamp(y, minY, maxY),
  };
}

export function defaultFlowerPosition(
  index: number,
  count: number,
  scale = flowerScaleForCount(count)
): BedPosition {
  const center = flowerBedCenter();
  const offset = flowerGrid(count, scale)[index] ?? { dx: 0, dy: 0 };
  return clampFlowerPosition(center.x + offset.dx, center.y + offset.dy, scale);
}

export function mergeFlowerPositions(
  garden: { flowers: { id: string }[] }[],
  existing: FlowerPositions
): FlowerPositions {
  const next: FlowerPositions = {};

  for (const bed of garden) {
    const scale = flowerScaleForCount(bed.flowers.length);
    bed.flowers.forEach((flower, index) => {
      if (existing[flower.id]) {
        next[flower.id] = clampFlowerPosition(existing[flower.id].x, existing[flower.id].y, scale);
        return;
      }
      next[flower.id] = defaultFlowerPosition(index, bed.flowers.length, scale);
    });
  }

  return next;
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

export const BED_LABEL = {
  fontSize: 13,
  lineHeight: 17,
  padX: 12,
  padY: 6,
  minWidth: GARDEN.bedW - 8,
  /** Target single-line width — roughly one garden bed across */
  wrapWidth: GARDEN.bedW,
};

/** Approximate monospace glyph width at the garden bed label size */
const BED_LABEL_CHAR_WIDTH = 7.7;

/** Fits one line on a bed-width label plaque without wrapping */
export const THEME_NAME_RECOMMENDED_CHARS = Math.max(
  12,
  Math.floor((GARDEN.bedW - BED_LABEL.padX * 2) / BED_LABEL_CHAR_WIDTH)
);

function wrapLabelWords(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [text];

  const lines: string[] = [];
  let current = "";

  const flush = () => {
    if (current) {
      lines.push(current);
      current = "";
    }
  };

  for (const word of words) {
    if (word.length > maxChars) {
      flush();
      for (let i = 0; i < word.length; i += maxChars) {
        lines.push(word.slice(i, i + maxChars));
      }
      continue;
    }

    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars) {
      flush();
      current = word;
    } else {
      current = next;
    }
  }

  flush();
  return lines.length ? lines : [text];
}

/** Prefer a single line; wrap only when the name exceeds the recommended theme length. */
export function layoutBedLabelLines(name: string): string[] {
  const text = name.trim();
  if (!text) return [""];

  return wrapLabelWords(text, THEME_NAME_RECOMMENDED_CHARS);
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
