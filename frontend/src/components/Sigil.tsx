// 🔮 Sigil Renderer — deterministic SVG sigil from a seed string.
//   Hashes the seed, then lays out N points on a circle and connects
//   them in a pattern derived from the hash. Always same seed → same sigil.

import React, { useMemo } from "react";
import Svg, {
  Circle,
  Line,
  Polygon,
  G,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";

type Props = {
  seed: string;
  size: number;
  color?: string;
};

// FNV-1a 32-bit — small, fast, deterministic
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export default function Sigil({ seed, size, color = "#00ffff" }: Props) {
  const data = useMemo(() => {
    const h = hash32(seed || "lumina");
    // 5-8 nodes on an outer circle
    const nodeCount = 5 + (h % 4);
    const r = size * 0.38;
    const cx = size / 2;
    const cy = size / 2;
    const rot = ((h >> 3) % 360) * (Math.PI / 180);
    const nodes = Array.from({ length: nodeCount }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / nodeCount;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    });
    // Connection step derived from hash — skip N nodes each draw
    const step = 1 + ((h >> 7) % (nodeCount - 1));
    const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const a = nodes[i];
      const b = nodes[(i + step) % nodeCount];
      lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    // Inner polygon of alternating nodes
    const innerPts = nodes
      .filter((_, i) => i % 2 === 0)
      .map((n) => `${n.x},${n.y}`)
      .join(" ");
    return { nodes, lines, innerPts, cx, cy, r };
  }, [seed, size]);

  const glow = color;
  const inner = color;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="sigilGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={glow} stopOpacity="0.45" />
          <Stop offset="100%" stopColor={glow} stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* Outer halo */}
      <Circle cx={data.cx} cy={data.cy} r={size * 0.48} fill="url(#sigilGlow)" />

      {/* Outer containment ring */}
      <Circle
        cx={data.cx}
        cy={data.cy}
        r={data.r + 10}
        stroke={inner}
        strokeOpacity={0.25}
        strokeWidth={1}
        fill="none"
      />

      {/* Connection lines */}
      <G>
        {data.lines.map((l, i) => (
          <Line
            key={i}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={inner}
            strokeWidth={1.4}
            strokeOpacity={0.75}
          />
        ))}
      </G>

      {/* Inner polygon */}
      {data.innerPts ? (
        <Polygon
          points={data.innerPts}
          fill={inner}
          fillOpacity={0.05}
          stroke={inner}
          strokeWidth={1}
          strokeOpacity={0.4}
        />
      ) : null}

      {/* Nodes */}
      {data.nodes.map((n, i) => (
        <Circle key={i} cx={n.x} cy={n.y} r={3.2} fill={inner} />
      ))}

      {/* Center dot */}
      <Circle cx={data.cx} cy={data.cy} r={2.4} fill={inner} />
    </Svg>
  );
}
