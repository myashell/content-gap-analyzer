"use client";

import { createContext, useContext } from "react";

export interface GardenTransform {
  scale: number;
  pan: { x: number; y: number };
  setBedDragging: (dragging: boolean) => void;
  setFlowerDragging: (dragging: boolean) => void;
}

export const GardenTransformContext = createContext<GardenTransform | null>(null);

export function useGardenTransform() {
  const ctx = useContext(GardenTransformContext);
  if (!ctx) {
    throw new Error("useGardenTransform must be used within DraggableGarden");
  }
  return ctx;
}
