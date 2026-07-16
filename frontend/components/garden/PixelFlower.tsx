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

const PETAL_ANGLES = [0, 60, 120, 180, 240, 300];
const INNER_PETAL_ANGLES = [30, 90, 150, 210, 270, 330];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function shiftColor(hex: string, delta: number): string {
  const raw = hex.replace("#", "");
  const normalized =
    raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.slice(0, 6);
  const num = parseInt(normalized, 16);
  const r = clamp(((num >> 16) & 255) + delta, 0, 255);
  const g = clamp(((num >> 8) & 255) + delta, 0, 255);
  const b = clamp((num & 255) + delta, 0, 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Smooth top-down bloom with layered petals, yellow center, and green foliage */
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
  const petalLight = shiftColor(petal, 42);
  const petalDark = shiftColor(petal, -38);
  const leafLight = shiftColor(leaf, 28);
  const leafDark = shiftColor(leaf, -24);
  const centerHi = shiftColor(center, 32);

  return (
    <g
      className="garden-flower"
      transform={`translate(${x}, ${y}) scale(${scale})`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <title>{flower.text_preview}</title>

      <ellipse cx="0" cy="5" rx="15" ry="11" fill="rgba(0,0,0,0.13)" />

      <ellipse cx="-11" cy="7" rx="7" ry="4.5" fill={leafDark} transform="rotate(-28 -11 7)" />
      <ellipse cx="11" cy="7" rx="7" ry="4.5" fill={leafLight} transform="rotate(28 11 7)" />
      <ellipse cx="0" cy="10" rx="6" ry="3.5" fill={leaf} />

      {PETAL_ANGLES.map((angle, i) => (
        <ellipse
          key={`petal-${angle}`}
          cx="0"
          cy="-12"
          rx="8"
          ry="13"
          fill={i % 2 === 0 ? petal : petalLight}
          stroke={petalDark}
          strokeWidth="0.6"
          transform={`rotate(${angle})`}
        />
      ))}

      {INNER_PETAL_ANGLES.map((angle) => (
        <ellipse
          key={`inner-${angle}`}
          cx="0"
          cy="-8"
          rx="5.5"
          ry="9"
          fill={petalDark}
          opacity="0.45"
          transform={`rotate(${angle})`}
        />
      ))}

      <circle cx="0" cy="0" r="7.5" fill={center} stroke={shiftColor(center, -40)} strokeWidth="0.5" />
      <circle cx="0" cy="0" r="4.5" fill={centerHi} />
      <circle cx="-1" cy="-1" r="1.5" fill="rgba(255,255,255,0.45)" />
    </g>
  );
}
