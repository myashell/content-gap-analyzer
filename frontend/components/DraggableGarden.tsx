"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { GARDEN, getBedCenter } from "./garden/garden-utils";
import { GardenTransformContext } from "./garden/GardenTransformContext";

export interface DraggableGardenHandle {
  panToBed: (slotIndex: number, bedNames?: string[], positions?: Record<string, { x: number; y: number }>) => void;
  panToPoint: (worldX: number, worldY: number) => void;
  panToCenter: () => void;
  resetView: () => void;
}

interface DraggableGardenProps {
  children: React.ReactNode;
  overlayWidth?: number;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.12;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const DraggableGarden = forwardRef<DraggableGardenHandle, DraggableGardenProps>(
  function DraggableGarden({ children, overlayWidth = 400 }, ref) {
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [baseScale, setBaseScale] = useState(0.75);
    const [zoom, setZoom] = useState(1);
    const [dragging, setDragging] = useState(false);
    const [bedDragging, setBedDragging] = useState(false);
    const [flowerDragging, setFlowerDragging] = useState(false);
    const lastPointer = useRef({ x: 0, y: 0 });
    const containerRef = useRef<HTMLDivElement>(null);
    const panRef = useRef(pan);
    const zoomRef = useRef(zoom);
    const baseScaleRef = useRef(baseScale);

    const scale = baseScale * zoom;

    useEffect(() => {
      panRef.current = pan;
    }, [pan]);

    useEffect(() => {
      zoomRef.current = zoom;
    }, [zoom]);

    useEffect(() => {
      baseScaleRef.current = baseScale;
    }, [baseScale]);

    const visibleCenter = useCallback(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 640) {
        const panelH = Math.min(h * 0.52, 420);
        return { x: w / 2, y: (h - panelH) / 2 };
      }
      const panel = Math.min(overlayWidth, w * 0.42);
      return { x: (w - panel) / 2, y: h / 2 };
    }, [overlayWidth]);

    const computeBaseScale = useCallback(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const panel = Math.min(overlayWidth, w * 0.42);
      const visibleW = w - panel;
      const scaleX = (visibleW / GARDEN.viewW) * 0.88;
      const scaleY = (h / GARDEN.viewH) * 0.88;
      return Math.min(scaleX, scaleY);
    }, [overlayWidth]);

    const panToPoint = useCallback(
      (worldX: number, worldY: number, scaleOverride?: number) => {
        const center = visibleCenter();
        const s = scaleOverride ?? baseScaleRef.current * zoomRef.current;
        setPan({
          x: center.x - worldX * s,
          y: center.y - worldY * s,
        });
      },
      [visibleCenter]
    );

    const panToCenter = useCallback(() => {
      panToPoint(GARDEN.centerX, GARDEN.centerY);
    }, [panToPoint]);

    const panToBed = useCallback(
      (
        slotIndex: number,
        bedNames?: string[],
        positions?: Record<string, { x: number; y: number }>
      ) => {
        const { x, y } = getBedCenter(slotIndex, positions, bedNames);
        panToPoint(x, y);
      },
      [panToPoint]
    );

    const resetView = useCallback(() => {
      zoomRef.current = 1;
      setZoom(1);
      const nextBase = computeBaseScale();
      baseScaleRef.current = nextBase;
      setBaseScale(nextBase);
      panToPoint(GARDEN.centerX, GARDEN.centerY, nextBase);
    }, [computeBaseScale, panToPoint]);

    const zoomAt = useCallback((clientX: number, clientY: number, nextZoom: number) => {
      const clamped = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
      const currentScale = baseScaleRef.current * zoomRef.current;
      const newScale = baseScaleRef.current * clamped;
      const p = panRef.current;
      const worldX = (clientX - p.x) / currentScale;
      const worldY = (clientY - p.y) / currentScale;

      zoomRef.current = clamped;
      setZoom(clamped);
      setPan({
        x: clientX - worldX * newScale,
        y: clientY - worldY * newScale,
      });
    }, []);

    useImperativeHandle(
      ref,
      () => ({ panToBed, panToPoint, panToCenter, resetView }),
      [panToBed, panToPoint, panToCenter, resetView]
    );

    useEffect(() => {
      const updateBaseScale = () => {
        const next = computeBaseScale();
        setBaseScale(next);
        baseScaleRef.current = next;
      };
      updateBaseScale();
      window.addEventListener("resize", updateBaseScale);
      return () => window.removeEventListener("resize", updateBaseScale);
    }, [computeBaseScale]);

    const didInitialPan = useRef(false);
    useEffect(() => {
      if (!didInitialPan.current) {
        resetView();
        didInitialPan.current = true;
      }
    }, [resetView]);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const onWheel = (e: WheelEvent) => {
        if (e.target instanceof Element && e.target.closest(".onboarding-panel, .garden-zoom-controls")) {
          return;
        }
        e.preventDefault();
        const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
        zoomAt(e.clientX, e.clientY, zoomRef.current + delta);
      };

      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    }, [zoomAt]);

    const isInteractiveTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          "button, a, input, textarea, select, .garden-flower, .garden-flower-draggable, .garden-bed-draggable, .onboarding-panel, .garden-hud, .garden-zoom-controls"
        )
      );
    };

    const onPointerDown = (e: React.PointerEvent) => {
      if (isInteractiveTarget(e.target) || bedDragging || flowerDragging) return;
      setDragging(true);
      lastPointer.current = { x: e.clientX, y: e.clientY };
      containerRef.current?.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: React.PointerEvent) => {
      if (!dragging || bedDragging || flowerDragging) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
    };

    const onPointerUp = (e: React.PointerEvent) => {
      setDragging(false);
      containerRef.current?.releasePointerCapture(e.pointerId);
    };

    const handleZoomIn = () => {
      const center = visibleCenter();
      zoomAt(center.x, center.y, zoomRef.current + ZOOM_STEP);
    };

    const handleZoomOut = () => {
      const center = visibleCenter();
      zoomAt(center.x, center.y, zoomRef.current - ZOOM_STEP);
    };

    const zoomPercent = Math.round(zoom * 100);

    const transformValue = { scale, pan, setBedDragging, setFlowerDragging };

    return (
      <GardenTransformContext.Provider value={transformValue}>
      <div
        ref={containerRef}
        className={`garden-canvas${dragging ? " is-dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="garden-canvas-inner"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: "0 0",
          }}
        >
          {children}
        </div>

        <div className="garden-hud">
          <p className="garden-hud-title">Content Garden</p>
          <p className="garden-hud-hint">Drag beds or flowers to arrange · Drag map to pan · Scroll to zoom</p>
        </div>

        <div className="garden-zoom-controls">
          <button
            type="button"
            className="garden-zoom-btn"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
          >
            −
          </button>
          <span className="garden-zoom-label">{zoomPercent}%</span>
          <button
            type="button"
            className="garden-zoom-btn"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
          >
            +
          </button>
          <button type="button" className="garden-zoom-reset" onClick={resetView}>
            Reset
          </button>
        </div>
      </div>
      </GardenTransformContext.Provider>
    );
  }
);

export default DraggableGarden;
