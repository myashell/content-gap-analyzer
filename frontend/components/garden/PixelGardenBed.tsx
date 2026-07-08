"use client";

import { useRef, useState } from "react";
import type { GardenBedLayout } from "@/lib/types";
import { useGardenTransform } from "./GardenTransformContext";
import PixelFlower from "./PixelFlower";
import { clampBedPosition, flowerGrid, GARDEN, PALETTE, type BedPosition } from "./garden-utils";

const { bedW: BED_W, bedH: BED_H } = GARDEN;

interface PixelGardenBedProps {
  bed: GardenBedLayout;
  position: BedPosition;
  onPositionChange: (position: BedPosition) => void;
}

const STATE_BORDER: Record<GardenBedLayout["state"], string> = {
  thriving: "#52b788",
  seedling: "#f4a261",
  empty: "#a8a29e",
  weed: "#bc6c25",
};

export default function PixelGardenBed({ bed, position, onPositionChange }: PixelGardenBedProps) {
  const { scale, setBedDragging } = useGardenTransform();
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, originX: 0, originY: 0 });
  const offsets = flowerGrid(bed.flowers.length);
  const border = STATE_BORDER[bed.state];

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setIsDragging(true);
    setBedDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
    };
    (e.currentTarget as SVGElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = (e.clientX - dragRef.current.startX) / scale;
    const dy = (e.clientY - dragRef.current.startY) / scale;
    onPositionChange(
      clampBedPosition(dragRef.current.originX + dx, dragRef.current.originY + dy)
    );
  };

  const endDrag = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    setBedDragging(false);
    (e.currentTarget as SVGElement).releasePointerCapture(e.pointerId);
  };

  return (
    <g
      className={`garden-bed garden-bed-draggable${isDragging ? " is-dragging" : ""}`}
      transform={`translate(${position.x - BED_W / 2}, ${position.y - BED_H / 2})`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <rect
        x="0"
        y="0"
        width={BED_W}
        height={BED_H}
        fill="transparent"
        className="garden-bed-hit"
      />

      <rect x="-4" y="-4" width={BED_W + 8} height={BED_H + 8} rx="4" fill={PALETTE.woodDark} />
      <rect x="0" y="0" width={BED_W} height={BED_H} rx="3" fill={PALETTE.woodMid} stroke={border} strokeWidth="3" />
      <rect x="6" y="6" width={BED_W - 12} height={BED_H - 12} rx="2" fill={PALETTE.soil} />

      {Array.from({ length: 6 }).map((_, i) => (
        <rect
          key={i}
          x={10 + (i % 3) * 22}
          y={12 + Math.floor(i / 3) * 18}
          width="5"
          height="3"
          fill={PALETTE.soilLight}
          opacity="0.35"
        />
      ))}

      {bed.flowers.length === 0 ? (
        <g transform={`translate(${BED_W / 2}, ${BED_H / 2 - 8})`} pointerEvents="none">
          <PixelFlower
            x={0}
            y={0}
            petal="#b8e0b0"
            center="#d4f0c8"
            leaf="#6aab5a"
            flower={{ id: "seed", text_preview: `No posts in "${bed.name}"`, category: bed.name }}
            scale={0.85}
          />
          <text
            x="0"
            y="22"
            textAnchor="middle"
            className="garden-bed-label"
            fill="#e7e5e4"
            fontSize="10"
          >
            empty
          </text>
        </g>
      ) : (
        <g pointerEvents="none">
          {bed.flowers.map((flower, i) => (
            <PixelFlower
              key={flower.id}
              x={BED_W / 2 + offsets[i].dx}
              y={BED_H / 2 - 10 + offsets[i].dy}
              petal={bed.color_petal}
              center={bed.color_center}
              leaf={bed.color_leaf}
              flower={flower}
              scale={bed.flowers.length > 10 ? 0.75 : 0.9}
              delay={i * 50}
            />
          ))}
        </g>
      )}

      <g pointerEvents="none">
        <rect x="20" y={BED_H - 22} width={BED_W - 40} height="18" rx="2" fill="rgba(255,255,255,0.9)" />
        <text
          x={BED_W / 2}
          y={BED_H - 9}
          textAnchor="middle"
          className="garden-bed-label"
          fill="#2d5a3d"
          fontSize="10"
        >
          {truncate(bed.name, 22)}
        </text>
      </g>
    </g>
  );
}

function truncate(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
