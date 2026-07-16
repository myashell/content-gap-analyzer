"use client";

import { useCallback, useRef, useState } from "react";
import type { GardenBedLayout } from "@/lib/types";
import { useGardenTransform } from "./GardenTransformContext";
import BedNameLabel from "./BedNameLabel";
import DraggableFlower from "./DraggableFlower";
import PixelFlower from "./PixelFlower";
import {
  BED_BOX,
  clampBedPosition,
  clampFlowerPosition,
  defaultFlowerPosition,
  flowerBedCenter,
  flowerScaleForCount,
  GARDEN,
  PALETTE,
  type BedPosition,
  type FlowerPositions,
} from "./garden-utils";

const { bedW: BED_W, bedH: BED_H } = GARDEN;
const BED_DRAG_BORDER = 14;

interface PixelGardenBedProps {
  bed: GardenBedLayout;
  position: BedPosition;
  flowerPositions: FlowerPositions;
  onPositionChange: (position: BedPosition) => void;
  onFlowerPositionChange: (flowerId: string, position: BedPosition) => void;
}

const STATE_BORDER: Record<GardenBedLayout["state"], string> = {
  thriving: "#52b788",
  seedling: "#f4a261",
  empty: "#a8a29e",
  weed: "#bc6c25",
};

export default function PixelGardenBed({
  bed,
  position,
  flowerPositions,
  onPositionChange,
  onFlowerPositionChange,
}: PixelGardenBedProps) {
  const { scale, setBedDragging } = useGardenTransform();
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, originX: 0, originY: 0 });
  const flowerScale = flowerScaleForCount(bed.flowers.length);
  const bedCenter = flowerBedCenter();
  const border = STATE_BORDER[bed.state];

  const moveFlower = useCallback(
    (flowerId: string, next: BedPosition) => {
      onFlowerPositionChange(flowerId, clampFlowerPosition(next.x, next.y, flowerScale));
    },
    [flowerScale, onFlowerPositionChange]
  );

  const onBedPointerDown = (e: React.PointerEvent) => {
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

  const onBedPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = (e.clientX - dragRef.current.startX) / scale;
    const dy = (e.clientY - dragRef.current.startY) / scale;
    onPositionChange(
      clampBedPosition(dragRef.current.originX + dx, dragRef.current.originY + dy)
    );
  };

  const endBedDrag = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    setBedDragging(false);
    (e.currentTarget as SVGElement).releasePointerCapture(e.pointerId);
  };

  const bedDragStrips = [
    { x: 0, y: 0, w: BED_W, h: BED_DRAG_BORDER },
    { x: 0, y: BED_H - BED_DRAG_BORDER, w: BED_W, h: BED_DRAG_BORDER },
    { x: 0, y: 0, w: BED_DRAG_BORDER, h: BED_H },
    { x: BED_W - BED_DRAG_BORDER, y: 0, w: BED_DRAG_BORDER, h: BED_H },
  ];

  return (
    <g
      className={`garden-bed${isDragging ? " is-dragging" : ""}`}
      transform={`translate(${position.x - BED_W / 2}, ${position.y - BED_H / 2})`}
    >
      <g pointerEvents="none">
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
      </g>

      {bedDragStrips.map((strip, i) => (
        <rect
          key={`bed-drag-${i}`}
          x={strip.x}
          y={strip.y}
          width={strip.w}
          height={strip.h}
          fill="transparent"
          className="garden-bed-hit garden-bed-draggable"
          onPointerDown={onBedPointerDown}
          onPointerMove={onBedPointerMove}
          onPointerUp={endBedDrag}
          onPointerCancel={endBedDrag}
        />
      ))}

      {bed.flowers.length === 0 ? (
        <g pointerEvents="none">
          <g transform={`translate(${bedCenter.x}, ${bedCenter.y})`}>
            <PixelFlower
              x={0}
              y={0}
              petal="#b8e0b0"
              center="#d4f0c8"
              leaf="#6aab5a"
              flower={{ id: "seed", text_preview: `No posts in "${bed.name}"`, category: bed.name }}
              scale={0.82}
            />
            <text
              x="0"
              y="18"
              textAnchor="middle"
              className="garden-bed-label"
              fill="#e7e5e4"
              fontSize="10"
            >
              empty
            </text>
          </g>
        </g>
      ) : (
        <g className="garden-bed-flowers">
          {bed.flowers.map((flower, i) => {
            const flowerPosition =
              flowerPositions[flower.id] ?? defaultFlowerPosition(i, bed.flowers.length, flowerScale);

            return (
              <DraggableFlower
                key={flower.id}
                flower={flower}
                position={flowerPosition}
                petal={bed.color_petal}
                center={bed.color_center}
                leaf={bed.color_leaf}
                scale={flowerScale}
                delay={i * 50}
                onPositionChange={(next) => moveFlower(flower.id, next)}
              />
            );
          })}
        </g>
      )}

      <g pointerEvents="none">
        <BedNameLabel name={bed.name} bedW={BED_W} bedH={BED_H} />
      </g>
    </g>
  );
}
