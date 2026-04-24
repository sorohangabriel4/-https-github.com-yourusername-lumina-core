// 📈 ProjectionChart — Compound growth area chart for ISA Tracker
// Self-contained SVG chart. No external chart lib.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Line,
  Circle,
  G,
  Text as SvgText,
} from "react-native-svg";

const CYAN = "#00ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type Point = { year: number; contributed: number; value: number };

type Props = {
  data: Point[];
  width: number;
  height: number;
};

// helper: format currency compact
const fmt = (n: number) => {
  if (n >= 1_000_000) return `£${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `£${(n / 1000).toFixed(0)}k`;
  if (n >= 1000) return `£${(n / 1000).toFixed(1)}k`;
  return `£${Math.round(n)}`;
};

export default function ProjectionChart({ data, width, height }: Props) {
  const { valuePath, valueArea, contribPath, gridY, xTicks, maxVal, minYear, maxYear, endPoint } = useMemo(() => {
    if (!data.length) {
      return {
        valuePath: "",
        valueArea: "",
        contribPath: "",
        gridY: [] as { y: number; label: string }[],
        xTicks: [] as { x: number; label: string }[],
        maxVal: 0,
        minYear: 0,
        maxYear: 0,
        endPoint: null as null | { x: number; y: number; value: number },
      };
    }
    const pad = { top: 18, right: 14, bottom: 26, left: 46 };
    const W = width - pad.left - pad.right;
    const H = height - pad.top - pad.bottom;

    const minY = data[0].year;
    const maxY = data[data.length - 1].year;
    const maxV = Math.max(...data.map((d) => d.value), 1);

    const xOf = (yr: number) => pad.left + ((yr - minY) / Math.max(1, maxY - minY)) * W;
    const yOf = (v: number) => pad.top + H - (v / maxV) * H;

    // Smooth line via cubic bezier between points
    const makePath = (key: "value" | "contributed") => {
      const pts = data.map((d) => ({ x: xOf(d.year), y: yOf(d[key]) }));
      if (pts.length < 2) return `M${pts[0]?.x ?? 0},${pts[0]?.y ?? 0}`;
      let d = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cx = (p0.x + p1.x) / 2;
        d += ` Q${cx.toFixed(2)},${p0.y.toFixed(2)} ${cx.toFixed(2)},${((p0.y + p1.y) / 2).toFixed(2)}`;
        d += ` T${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
      }
      return d;
    };

    const valuePath = makePath("value");
    const contribPath = makePath("contributed");
    // area for value fill
    const valueArea =
      valuePath +
      ` L${xOf(maxY).toFixed(2)},${(pad.top + H).toFixed(2)}` +
      ` L${xOf(minY).toFixed(2)},${(pad.top + H).toFixed(2)} Z`;

    const gridY: { y: number; label: string }[] = [];
    const tickCount = 4;
    for (let i = 0; i <= tickCount; i++) {
      const v = (maxV / tickCount) * i;
      gridY.push({ y: yOf(v), label: fmt(v) });
    }

    const years = maxY - minY;
    const xTickCount = Math.min(5, years);
    const xTicks: { x: number; label: string }[] = [];
    for (let i = 0; i <= xTickCount; i++) {
      const yr = minY + Math.round((years / xTickCount) * i);
      xTicks.push({ x: xOf(yr), label: `Y${yr}` });
    }

    const last = data[data.length - 1];
    const endPoint = { x: xOf(last.year), y: yOf(last.value), value: last.value };

    return { valuePath, valueArea, contribPath, gridY, xTicks, maxVal: maxV, minYear: minY, maxYear: maxY, endPoint };
  }, [data, width, height]);

  if (!data.length) return <View style={{ width, height }} />;

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={CYAN} stopOpacity={0.32} />
            <Stop offset="1" stopColor={CYAN} stopOpacity={0} />
          </LinearGradient>
        </Defs>

        {/* horizontal gridlines */}
        {gridY.map((g, i) => (
          <G key={`gy-${i}`}>
            <Line
              x1={44}
              x2={width - 14}
              y1={g.y}
              y2={g.y}
              stroke={CYAN}
              strokeOpacity={0.08}
              strokeWidth={1}
            />
            <SvgText
              x={40}
              y={g.y + 3}
              fill={CYAN}
              fillOpacity={0.45}
              fontSize={9}
              fontFamily={MONO as any}
              textAnchor="end"
            >
              {g.label}
            </SvgText>
          </G>
        ))}

        {/* x axis ticks */}
        {xTicks.map((t, i) => (
          <SvgText
            key={`xt-${i}`}
            x={t.x}
            y={height - 8}
            fill={CYAN}
            fillOpacity={0.45}
            fontSize={9}
            fontFamily={MONO as any}
            textAnchor="middle"
          >
            {t.label}
          </SvgText>
        ))}

        {/* filled area for value */}
        <Path d={valueArea} fill="url(#areaGrad)" />

        {/* contributed line (dashed, dimmer) */}
        <Path
          d={contribPath}
          stroke={CYAN}
          strokeOpacity={0.35}
          strokeWidth={1.2}
          strokeDasharray="4,4"
          fill="none"
        />

        {/* value line (bright cyan) */}
        <Path d={valuePath} stroke={CYAN} strokeWidth={2} fill="none" />

        {/* end marker */}
        {endPoint ? (
          <>
            <Circle cx={endPoint.x} cy={endPoint.y} r={5} fill={CYAN} fillOpacity={0.2} />
            <Circle cx={endPoint.x} cy={endPoint.y} r={2.5} fill={CYAN} />
          </>
        ) : null}
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: CYAN }]} />
          <Text style={styles.legendText}>PROJECTED</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.legendDashed]} />
          <Text style={styles.legendText}>CONTRIBUTED</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
  legend: {
    position: "absolute",
    top: 4,
    right: 8,
    flexDirection: "row",
    gap: 12,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 10, height: 2, borderRadius: 1 },
  legendDashed: {
    backgroundColor: "transparent",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,255,255,0.5)",
    borderStyle: "dashed",
    height: 0,
    width: 12,
  },
  legendText: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
  },
});
