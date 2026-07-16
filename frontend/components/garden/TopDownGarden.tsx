import type { GardenBedLayout } from "@/lib/types";
import PixelGardenBed from "./PixelGardenBed";
import { GARDEN, PALETTE, type BedPositions, type FlowerPositions } from "./garden-utils";

interface TopDownGardenProps {
  garden: GardenBedLayout[];
  bedPositions: BedPositions;
  flowerPositions: FlowerPositions;
  onBedPositionChange: (bedName: string, position: { x: number; y: number }) => void;
  onFlowerPositionChange: (flowerId: string, position: { x: number; y: number }) => void;
}

export default function TopDownGarden({
  garden,
  bedPositions,
  flowerPositions,
  onBedPositionChange,
  onFlowerPositionChange,
}: TopDownGardenProps) {
  const { viewW, viewH, centerX, centerY, tileSize, margin } = GARDEN;
  const cols = Math.ceil(viewW / tileSize);
  const rows = Math.ceil(viewH / tileSize);
  const pathW = 40;
  const innerW = viewW - margin * 2;
  const innerH = viewH - margin * 2;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      width={viewW}
      height={viewH}
      className="topdown-garden-svg"
      role="img"
      aria-label="Top-down content garden"
    >
      <defs>
        <pattern id="grassTile" width={tileSize} height={tileSize} patternUnits="userSpaceOnUse">
          <rect width={tileSize} height={tileSize} fill={PALETTE.grassMid} />
          <rect width={tileSize / 2} height={tileSize / 2} fill={PALETTE.grassLight} />
          <rect x={tileSize / 2} y={tileSize / 2} width={tileSize / 2} height={tileSize / 2} fill={PALETTE.grassDark} opacity="0.35" />
        </pattern>
        <pattern id="pathTile" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={PALETTE.pathMid} />
          <rect width="6" height="6" fill={PALETTE.pathLight} />
          <rect x="6" y="6" width="6" height="6" fill={PALETTE.pathDark} opacity="0.25" />
        </pattern>
      </defs>

      {/* grass field */}
      <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grassTile)" />

      {/* grass variation patches */}
      {Array.from({ length: cols * rows }).map((_, i) => {
        const gx = i % cols;
        const gy = Math.floor(i / cols);
        if ((gx + gy) % 5 !== 0) return null;
        const variant = (gx + gy) % 3;
        const fill =
          variant === 0 ? PALETTE.grassLight : variant === 1 ? PALETTE.grassMid : PALETTE.grassDark;
        return (
          <rect
            key={`patch-${gx}-${gy}`}
            x={gx * tileSize}
            y={gy * tileSize}
            width={tileSize}
            height={tileSize}
            fill={fill}
            opacity="0.25"
          />
        );
      })}

      {/* stone cross paths */}
      <rect
        x={centerX - pathW / 2}
        y={margin}
        width={pathW}
        height={innerH}
        fill="url(#pathTile)"
        opacity="0.95"
      />
      <rect
        x={margin}
        y={centerY - pathW / 2}
        width={innerW}
        height={pathW}
        fill="url(#pathTile)"
        opacity="0.95"
      />

      {/* perimeter fence */}
      <FenceRow x={margin} y={margin + 8} length={innerW} horizontal />
      <FenceRow x={margin} y={viewH - margin - 8} length={innerW} horizontal />
      <FenceRow x={margin - 8} y={margin + 8} length={innerH - 16} horizontal={false} />
      <FenceRow x={viewW - margin + 8} y={margin + 8} length={innerH - 16} horizontal={false} />

      {/* decorative bushes */}
      <Bush x={margin + 36} y={margin + 36} />
      <Bush x={viewW - margin - 36} y={margin + 36} />
      <Bush x={margin + 36} y={viewH - margin - 36} />
      <Bush x={viewW - margin - 36} y={viewH - margin - 36} />

      {/* central fountain — top-down pool */}
      <g className="garden-fountain">
        <circle cx={centerX} cy={centerY} r="54" fill={PALETTE.pathDark} />
        <circle cx={centerX} cy={centerY} r="48" fill={PALETTE.pathMid} />
        <circle cx={centerX} cy={centerY} r="38" fill={PALETTE.waterMid} stroke={PALETTE.waterDark} strokeWidth="2" />
        <circle cx={centerX - 10} cy={centerY - 6} r="8" fill={PALETTE.waterRipple} opacity="0.5" />
        <circle cx={centerX + 11} cy={centerY + 8} r="10" fill={PALETTE.waterRipple} opacity="0.35" />
        <circle cx={centerX} cy={centerY} r="6" fill={PALETTE.waterLight} />
        <rect x={centerX - 5} y={centerY - 5} width="10" height="10" fill="#d8d0c4" />
        <rect x={centerX - 2} y={centerY - 2} width="4" height="4" fill="#e8e0d4" />
      </g>

      {/* category beds */}
      {garden.map((bed, i) => {
        const position = bedPositions[bed.name];
        if (!position) return null;
        return (
          <PixelGardenBed
            key={`${bed.name}-${i}`}
            bed={bed}
            position={position}
            flowerPositions={flowerPositions}
            onPositionChange={(next) => onBedPositionChange(bed.name, next)}
            onFlowerPositionChange={onFlowerPositionChange}
          />
        );
      })}
    </svg>
  );
}

function Bush({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle cx="0" cy="0" r="14" fill={PALETTE.bush} opacity="0.85" />
      <circle cx="-6" cy="-3" r="9" fill="#7ec88a" />
      <circle cx="8" cy="2" r="8" fill="#5aab6a" />
    </g>
  );
}

function FenceRow({
  x,
  y,
  length,
  horizontal = true,
}: {
  x: number;
  y: number;
  length: number;
  horizontal?: boolean;
}) {
  const posts = Math.floor(length / 36);
  return (
    <g transform={`translate(${x}, ${y})`}>
      {Array.from({ length: posts }).map((_, i) => {
        const px = horizontal ? i * 36 : 0;
        const py = horizontal ? 0 : i * 36;
        return (
          <g key={i} transform={`translate(${px}, ${py})`}>
            <rect x="-2" y="-10" width="4" height="14" fill={PALETTE.fencePost} />
          </g>
        );
      })}
      {horizontal ? (
        <>
          <rect x="0" y="-6" width={length} height="3" fill={PALETTE.fence} />
          <rect x="0" y="-2" width={length} height="2" fill={PALETTE.fence} opacity="0.85" />
        </>
      ) : (
        <>
          <rect x="-6" y="0" width="3" height={length} fill={PALETTE.fence} />
          <rect x="-2" y="0" width="2" height={length} fill={PALETTE.fence} opacity="0.85" />
        </>
      )}
    </g>
  );
}
