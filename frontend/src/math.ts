// 🔢 MATH — safe expression evaluator + plotter.
//
// Handles common function plots natively: sin(x), cos(x), x^2 + 3x - 5,
// tan(x)/2, sqrt(x), exp(-x^2), etc.
//
// Safety model:
//   1. Whitelist-filter input characters (digits, letters, operators, parens, spaces, dots)
//   2. Replace named functions/constants with Math.X equivalents
//   3. Build via `new Function('x', ...)` — sandboxed to the single param
//   4. Test-evaluate; reject on throw or non-finite at multiple samples

const FN_WORDS = [
  "asin", "acos", "atan",
  "sinh", "cosh", "tanh",
  "sqrt", "cbrt", "log10", "log2",
  "exp", "abs", "floor", "ceil", "round", "sign",
  "sin", "cos", "tan", "log",
];

// Normalize pretty unicode math → ascii
function normalizeUnicode(s: string): string {
  return s
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/⁴/g, "^4")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/gi, "pi")
    .replace(/√/g, "sqrt");
}

export function makeMathFn(input: string): ((x: number) => number) | null {
  if (!input || typeof input !== "string") return null;
  let raw = normalizeUnicode(input.trim());
  if (!raw || raw.length > 120) return null;

  // Whitelist: digits, letters, ops, parens, commas, underscores, dots, spaces
  if (!/^[0-9a-zA-Z\s+\-*/^().,_%]+$/.test(raw)) return null;
  // Quick pre-check: must contain the letter x somewhere. (Strict word-boundary
  // check happens later, AFTER we insert implicit `*` between digit and x.)
  if (!/x/i.test(raw)) return null;

  // Disambiguate unary-minus before exponent: `-x^2` → `-(x^2)` so the
  // downstream `**` form compiles in strict JS.
  let expr = raw.replace(
    /(^|[^A-Za-z_0-9.)])-\s*([A-Za-z_][A-Za-z_0-9]*|\d+(?:\.\d+)?|\([^()]*\))\s*\^\s*([A-Za-z_0-9.]+|\([^()]*\))/g,
    "$1-($2^$3)"
  );
  // Normalize operators: ^ → **
  expr = expr.replace(/\^/g, "**");
  // Insert * between digit and identifier/paren (e.g. 2x → 2*x, 3(x+1) → 3*(x+1))
  expr = expr.replace(/(\d)(\s*)([a-zA-Z(])/g, "$1*$3");
  // Insert * between ) and identifier/digit/paren
  expr = expr.replace(/\)(\s*)([a-zA-Z0-9(])/g, ")*$2");

  // Map function words → Math.*  (longer names first to avoid `sin` eating `sinh`)
  for (const fn of FN_WORDS) {
    const tgt = fn === "ln" ? "log" : fn;
    const re = new RegExp(`\\b${fn}\\b`, "g");
    expr = expr.replace(re, `__M_${tgt}__`);
  }
  // `ln` alias
  expr = expr.replace(/\bln\b/g, "__M_log__");
  // Constants (guard against capturing the x variable or Math.X prefixes)
  expr = expr.replace(/\bpi\b/gi, "Math.PI");
  expr = expr.replace(/(^|[^a-zA-Z_.0-9])e(?![a-zA-Z_0-9])/g, "$1Math.E");
  // Swap sentinels → Math.*
  expr = expr.replace(/__M_([a-z0-9]+)__/g, "Math.$1");

  // Final safety check — no function calls NOT preceded by a dot
  // (our whitelist words were rewritten to Math.X form, so every legit call
  // now has a `.` immediately before the name).
  if (/(?:^|[^.a-zA-Z_0-9])\b[a-zA-Z_][a-zA-Z_0-9]*\s*\(/.test(expr)) return null;
  // And no bare identifiers other than x / Math
  const bareIds = expr.match(/\b[a-zA-Z_][a-zA-Z_0-9]*\b/g) || [];
  for (const id of bareIds) {
    if (id === "x" || id === "Math" || id.startsWith("PI") || id === "E") continue;
    if (/^(PI|E)$/.test(id)) continue;
    // must be a Math.* property we allowed
    if (!/^(sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|sqrt|cbrt|log|log10|log2|exp|abs|floor|ceil|round|sign|PI|E)$/.test(id)) {
      return null;
    }
  }

  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function("x", `"use strict"; return (${expr});`) as (x: number) => number;
    // Sanity test across a few points
    let ok = 0;
    for (const t of [-1, 0, 0.5, 1]) {
      try {
        const v = fn(t);
        if (typeof v === "number" && Number.isFinite(v)) ok++;
      } catch { /* some fns throw at certain x */ }
    }
    if (ok === 0) return null;
    return fn;
  } catch {
    return null;
  }
}

// Sample a function over [xMin, xMax] into [x, y] pairs, skipping NaN/Infinity
export function samplePoints(
  fn: (x: number) => number,
  xMin = -5,
  xMax = 5,
  steps = 320
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const x = xMin + ((xMax - xMin) * i) / steps;
    let y = NaN;
    try { y = fn(x); } catch { y = NaN; }
    if (Number.isFinite(y)) out.push([x, y]);
  }
  return out;
}

// ---------- Natural-language intent extraction ----------

// Try to extract a math expression from free-form text.
// Examples that should resolve:
//   "plot y = sin(x)"            → "sin(x)"
//   "graph x^2 + 2x - 1"         → "x**2 + 2x - 1"
//   "draw f(x) = 1/(1+x^2)"      → "1/(1+x^2)"
//   "visualize the curve sin(x)/x"→ "sin(x)/x"
//   "show me exp(-x^2)"           → "exp(-x^2)"
export function extractMathExpression(text: string): string | null {
  if (!text) return null;
  let t = normalizeUnicode(text).trim();

  // Strip leading intent verbs + optional articles/filler
  t = t.replace(
    /^\s*(?:please\s+)?(?:can\s+you\s+)?(?:plot|graph|chart|draw|sketch|visualize|visualise|show(?:\s+me)?|render|display)\s+(?:the\s+|a\s+|an\s+)?(?:graph\s+of\s+|curve\s+of\s+|function\s+|equation\s+|plot\s+of\s+)?/i,
    ""
  );

  // If "y = ..." or "f(x) = ..." form → keep RHS
  const eqMatch = t.match(/(?:^|\b)(?:y|f\s*\(\s*x\s*\))\s*=\s*(.+)$/i);
  if (eqMatch && eqMatch[1]) t = eqMatch[1].trim();

  // Strip trailing period/question
  t = t.replace(/[.!?]+\s*$/, "").trim();
  // Strip trailing " from -2 to 5" style hints (we handle ranges separately later)
  t = t.replace(/\s+(?:from|for|on|over|between)\s+.*$/i, "").trim();
  // Strip common trailing fillers
  t = t.replace(/\s+(?:please|for\s+me|now)\s*$/i, "").trim();

  if (!t) return null;

  // If it still looks like a full sentence (multiple words and no x-dependent math), bail
  // But allow short natural phrases like "parabola" → handled separately below
  if (!/[x]/i.test(t)) return null;

  // Final validation: can we actually compile it?
  if (!makeMathFn(t)) return null;
  return t;
}

// Try to infer an xRange from phrases like "from -2 to 5", else default.
export function extractXRange(text: string): [number, number] {
  const m = (text || "").match(/\b(?:from|between|for)\s+(-?\d+(?:\.\d+)?)\s+(?:to|and|until|-|–|—)\s+(-?\d+(?:\.\d+)?)/i);
  if (m) {
    const a = parseFloat(m[1]);
    const b = parseFloat(m[2]);
    if (Number.isFinite(a) && Number.isFinite(b) && a < b) {
      return [a, b];
    }
  }
  return [-5, 5];
}

// Compute auto Y-range from sampled points (robust: drop outliers beyond 1.5*IQR)
export function autoYRange(points: Array<[number, number]>): [number, number] {
  if (!points.length) return [-1, 1];
  const ys = points.map((p) => p[1]).slice().sort((a, b) => a - b);
  const n = ys.length;
  const q1 = ys[Math.floor(n * 0.1)];
  const q3 = ys[Math.floor(n * 0.9)];
  const iqr = Math.max(q3 - q1, 1e-6);
  const lo = q1 - 1.5 * iqr;
  const hi = q3 + 1.5 * iqr;
  const filtered = ys.filter((y) => y >= lo && y <= hi);
  const mn = filtered.length ? Math.min(...filtered) : ys[0];
  const mx = filtered.length ? Math.max(...filtered) : ys[n - 1];
  const pad = Math.max((mx - mn) * 0.15, 0.5);
  return [mn - pad, mx + pad];
}

export type PlotData = {
  expr: string;
  label: string; // nicely formatted e.g. "y = sin(x)"
  points: Array<[number, number]>;
  xRange: [number, number];
  yRange: [number, number];
};

// High-level: turn raw user text into a PlotData (or null)
export function tryPlot(text: string): PlotData | null {
  const expr = extractMathExpression(text);
  if (!expr) return null;
  const fn = makeMathFn(expr);
  if (!fn) return null;
  const xRange = extractXRange(text);
  const points = samplePoints(fn, xRange[0], xRange[1], 360);
  if (points.length < 8) return null;
  const yRange = autoYRange(points);
  const label = `y = ${expr}`;
  return { expr, label, points, xRange, yRange };
}
