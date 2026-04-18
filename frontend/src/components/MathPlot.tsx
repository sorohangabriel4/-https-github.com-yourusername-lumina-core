// 🌊 MathPlot — native SVG renderer for univariate functions.
// Draws axes, gridlines, zero-lines and the curve with an amber Sigil glow.

import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, {
  Line,
  Path,
  Rect,
  G,
  Text as SvgText,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";

export type MathPlotProps = {
  label: string;
  points: Array<[number, number]>;
  xRange: [number, number];
  yRange: [number, number];
  width?: number;
  height?: number;
};

// "Nice" tick step for a given range (1/2/5 * 10^n)
function niceStep(range: number, target = 6): number {
  if (!Number.isFinite(range) || range <= 0) return 1;
  const raw = range / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  const step = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return step * pow;
}

function fmtTick(v: number): string {
  if (Math.abs(v) < 1e-9) return "0";
  const abs = Math.abs(v);
  if (abs >= 1000 || abs < 0.01) return v.toExponential(1);
  return String(Number(v.toFixed(2)));
}

export default function MathPlot({
  label,
  points,
  xRange,
  yRange,
  width = 300,
  height = 220,
}: MathPlotProps) {
  const PAD_L = 34;
  const PAD_R = 10;
  const PAD_T = 14;
  const PAD_B = 22;

  const W = width;
  const H = height;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const [xMin, xMax] = xRange;
  const [yMin, yMax] = yRange;
  const xSpan = Math.max(xMax - xMin, 1e-9);
  const ySpan = Math.max(yMax - yMin, 1e-9);

  const toPx = (x: number, y: number): [number, number] => [
    PAD_L + ((x - xMin) / xSpan) * innerW,
    PAD_T + (1 - (y - yMin) / ySpan) * innerH,
  ];

  const xStep = useMemo(() => niceStep(xSpan), [xSpan]);
  const yStep = useMemo(() => niceStep(ySpan), [ySpan]);

  const xTicks: number[] = useMemo(() => {
    const out: number[] = [];
    const start = Math.ceil(xMin / xStep) * xStep;
    for (let v = start; v <= xMax + 1e-9; v += xStep) out.push(v);
    return out;
  }, [xMin, xMax, xStep]);

  const yTicks: number[] = useMemo(() => {
    const out: number[] = [];
    const start = Math.ceil(yMin / yStep) * yStep;
    for (let v = start; v <= yMax + 1e-9; v += yStep) out.push(v);
    return out;
  }, [yMin, yMax, yStep]);

  // Build path — split into segments at discontinuities (large jumps)
  const pathD = useMemo(() => {
    if (!points.length) return "";
    let d = "";
    let prev: [number, number] | null = null;
    const jumpThreshold = ySpan * 0.5; // heuristic — break on big y-gaps
    for (const [x, y] of points) {
      const [px, py] = toPx(x, y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) { prev = null; continue; }
      if (!prev || Math.abs(y - prev[1]) > jumpThreshold) {
        d += `M ${px.toFixed(2)} ${py.toFixed(2)} `;
      } else {
        d += `L ${px.toFixed(2)} ${py.toFixed(2)} `;
      }
      prev = [x, y];
    }
    return d.trim();
  }, [points, xMin, xMax, yMin, yMax, innerW, innerH]);

  // zero lines
  const [zeroXpx] = toPx(0, 0);
  const [, zeroYpx] = toPx(0, 0);
  const zeroXVisible = 0 >= xMin && 0 <= xMax;
  const zeroYVisible = 0 >= yMin && 0 <= yMax;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="curveGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#ffb347" stopOpacity="0.9" />
            <Stop offset="0.5" stopColor="#ffd580" stopOpacity="1" />
            <Stop offset="1" stopColor="#ffb347" stopOpacity="0.9" />
          </LinearGradient>
        </Defs>

        {/* frame */}
        <Rect
          x={PAD_L}
          y={PAD_T}
          width={innerW}
          height={innerH}
          fill="#0a0a12"
          stroke="#1c1c28"
          strokeWidth={1}
        />

        {/* gridlines */}
        <G opacity={0.35}>
          {xTicks.map((v, i) => {
            const [px] = toPx(v, 0);
            return (
              <Line
                key={`gx-${i}`}
                x1={px}
                x2={px}
                y1={PAD_T}
                y2={PAD_T + innerH}
                stroke="#2a2a3a"
                strokeWidth={0.7}
              />
            );
          })}
          {yTicks.map((v, i) => {
            const [, py] = toPx(0, v);
            return (
              <Line
                key={`gy-${i}`}
                x1={PAD_L}
                x2={PAD_L + innerW}
                y1={py}
                y2={py}
                stroke="#2a2a3a"
                strokeWidth={0.7}
              />
            );
          })}
        </G>

        {/* zero axes */}
        {zeroYVisible && (
          <Line
            x1={PAD_L}
            x2={PAD_L + innerW}
            y1={zeroYpx}
            y2={zeroYpx}
            stroke="#4a4a66"
            strokeWidth={1}
          />
        )}
        {zeroXVisible && (
          <Line
            x1={zeroXpx}
            x2={zeroXpx}
            y1={PAD_T}
            y2={PAD_T + innerH}
            stroke="#4a4a66"
            strokeWidth={1}
          />
        )}

        {/* axis tick labels */}
        {xTicks.map((v, i) => {
          const [px] = toPx(v, 0);
          return (
            <SvgText
              key={`xl-${i}`}
              x={px}
              y={PAD_T + innerH + 14}
              fill="#888899"
              fontSize={9}
              textAnchor="middle"
            >
              {fmtTick(v)}
            </SvgText>
          );
        })}
        {yTicks.map((v, i) => {
          const [, py] = toPx(0, v);
          return (
            <SvgText
              key={`yl-${i}`}
              x={PAD_L - 4}
              y={py + 3}
              fill="#888899"
              fontSize={9}
              textAnchor="end"
            >
              {fmtTick(v)}
            </SvgText>
          );
        })}

        {/* curve glow (wide, low-opacity stroke underneath) */}
        {pathD ? (
          <Path d={pathD} fill="none" stroke="#ffb347" strokeWidth={5} strokeOpacity={0.18} />
        ) : null}
        {/* curve */}
        {pathD ? (
          <Path d={pathD} fill="none" stroke="url(#curveGrad)" strokeWidth={1.8} />
        ) : null}
      </Svg>
      <Text style={styles.footnote}>
        x ∈ [{fmtTick(xMin)}, {fmtTick(xMax)}]  ·  native render
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 4,
    marginBottom: 2,
    alignSelf: "stretch",
  },
  label: {
    color: "#ffd580",
    fontSize: 13,
    fontFamily: "Courier",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  footnote: {
    color: "#666677",
    fontSize: 10,
    fontFamily: "Courier",
    marginTop: 4,
    letterSpacing: 0.4,
  },
});
