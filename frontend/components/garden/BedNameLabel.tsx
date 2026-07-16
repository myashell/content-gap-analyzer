"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BED_LABEL, layoutBedLabelLines } from "./garden-utils";

interface BedNameLabelProps {
  name: string;
  bedW: number;
  bedH: number;
}

export default function BedNameLabel({ name, bedW, bedH }: BedNameLabelProps) {
  const textRef = useRef<SVGTextElement>(null);
  const lines = useMemo(() => layoutBedLabelLines(name), [name]);
  const [box, setBox] = useState({
    width: BED_LABEL.minWidth,
    height: BED_LABEL.lineHeight + BED_LABEL.padY * 2,
  });

  useLayoutEffect(() => {
    const node = textRef.current;
    if (!node) return;

    const { width, height } = node.getBBox();
    setBox({
      width: Math.max(BED_LABEL.minWidth, width + BED_LABEL.padX * 2),
      height: height + BED_LABEL.padY * 2,
    });
  }, [name, lines]);

  const labelX = (bedW - box.width) / 2;
  const labelY = bedH + 4;
  const textY = labelY + BED_LABEL.padY + BED_LABEL.fontSize * 0.85;

  return (
    <g pointerEvents="none" className="garden-bed-label-group">
      <rect
        x={labelX}
        y={labelY}
        width={box.width}
        height={box.height}
        rx="4"
        fill="rgba(255,255,255,0.94)"
        stroke="rgba(45, 90, 61, 0.18)"
        strokeWidth="1"
      />
      <text
        ref={textRef}
        x={bedW / 2}
        y={textY}
        textAnchor="middle"
        className="garden-bed-label"
        fill="#2d5a3d"
        fontSize={BED_LABEL.fontSize}
      >
        {lines.map((line, i) => (
          <tspan key={`${line}-${i}`} x={bedW / 2} dy={i === 0 ? 0 : BED_LABEL.lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}
