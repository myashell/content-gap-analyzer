"use client";

import { useEffect, useRef, useState } from "react";
import type { GardenFlower } from "@/lib/types";
import { useGardenTransform } from "./GardenTransformContext";
import PixelFlower from "./PixelFlower";
import { clampFlowerPosition, type BedPosition } from "./garden-utils";

interface DraggableFlowerProps {
  flower: GardenFlower;
  position: BedPosition;
  petal: string;
  center: string;
  leaf: string;
  scale: number;
  delay?: number;
  onPositionChange: (position: BedPosition) => void;
}

export default function DraggableFlower({
  flower,
  position,
  petal,
  center,
  leaf,
  scale,
  delay = 0,
  onPositionChange,
}: DraggableFlowerProps) {
  const { scale: gardenScale, setFlowerDragging } = useGardenTransform();
  const [isDragging, setIsDragging] = useState(false);
  const [dragPosition, setDragPosition] = useState(position);
  const onPositionChangeRef = useRef(onPositionChange);
  const gardenScaleRef = useRef(gardenScale);
  const scaleRef = useRef(scale);
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  onPositionChangeRef.current = onPositionChange;
  gardenScaleRef.current = gardenScale;
  scaleRef.current = scale;

  useEffect(() => {
    if (!isDragging) {
      setDragPosition(position);
    }
  }, [position, isDragging]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    setIsDragging(true);
    setFlowerDragging(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
    };
    setDragPosition(position);
  };

  useEffect(() => {
    if (!isDragging) return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragRef.current.pointerId) return;
      const dx = (e.clientX - dragRef.current.startX) / gardenScaleRef.current;
      const dy = (e.clientY - dragRef.current.startY) / gardenScaleRef.current;
      const next = clampFlowerPosition(
        dragRef.current.originX + dx,
        dragRef.current.originY + dy,
        scaleRef.current
      );
      setDragPosition(next);
      onPositionChangeRef.current(next);
    };

    const endDrag = (e: PointerEvent) => {
      if (e.pointerId !== dragRef.current.pointerId) return;
      const next = clampFlowerPosition(
        dragRef.current.originX + (e.clientX - dragRef.current.startX) / gardenScaleRef.current,
        dragRef.current.originY + (e.clientY - dragRef.current.startY) / gardenScaleRef.current,
        scaleRef.current
      );
      setDragPosition(next);
      onPositionChangeRef.current(next);
      setIsDragging(false);
      setFlowerDragging(false);
      dragRef.current.pointerId = -1;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [isDragging, setFlowerDragging]);

  const displayPosition = isDragging ? dragPosition : position;

  return (
    <g
      className={`garden-flower-draggable${isDragging ? " is-dragging" : ""}`}
      transform={`translate(${displayPosition.x}, ${displayPosition.y})`}
      onPointerDown={onPointerDown}
    >
      <g pointerEvents="none">
        <PixelFlower
          x={0}
          y={0}
          petal={petal}
          center={center}
          leaf={leaf}
          flower={flower}
          scale={scale}
          delay={delay}
        />
      </g>
      <circle cx="0" cy="0" r="34" fill="transparent" className="garden-flower-hit" />
    </g>
  );
}
