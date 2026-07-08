import type { GardenFlower } from "@/lib/types";

interface PixelFlowerProps {
  x: number;
  y: number;
  petal: string;
  center: string;
  leaf: string;
  flower: GardenFlower;
  scale?: number;
  delay?: number;
}

/** Top-down pixel flower — circular petal cluster seen from above */
export default function PixelFlower({
  x,
  y,
  petal,
  center,
  leaf,
  flower,
  scale = 1,
  delay = 0,
}: PixelFlowerProps) {
  const s = scale;
  return (
    <g
      className="garden-flower"
      transform={`translate(${x}, ${y}) scale(${s})`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <title>{flower.text_preview}</title>
      <circle cx="0" cy="1" r="6" fill="rgba(0,0,0,0.12)" />
      <rect x="-1" y="-1" width="2" height="3" fill={leaf} />
      <rect x="-4" y="-5" width="3" height="3" fill={petal} />
      <rect x="1" y="-5" width="3" height="3" fill={petal} />
      <rect x="-5" y="-2" width="3" height="3" fill={petal} opacity="0.9" />
      <rect x="2" y="-2" width="3" height="3" fill={petal} opacity="0.9" />
      <rect x="-1" y="-7" width="3" height="3" fill={petal} />
      <rect x="-1" y="0" width="3" height="3" fill={petal} opacity="0.85" />
      <rect x="-2" y="-3" width="4" height="4" fill={center} />
    </g>
  );
}
