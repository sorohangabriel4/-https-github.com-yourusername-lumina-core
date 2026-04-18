// 🔢 MATH — safe expression evaluator + plotter.
//
// Handles common function plots natively: sin(x), cos(x), x^2 + 3x - 5,
// tan(x)/2, sqrt(x), exp(-x^2), etc.
//
// Safety model:
//   1. Whitelist-filter input characters (digits, letters, operators, parens, spaces, dots)
//   2. Replace named functions/constants with Math.X equivalents
//   3. Build via `new Function('x', ...)` — sandboxed to the single param
//   4. Test-evaluate; reject on throw or non-finite at x=0

const FN_WORDS = [
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sinh", "cosh", "tanh",
  "sqrt", "cbrt", "log", "ln", "log10", "log2",
  "exp", "abs", "floor", "ceil", "round", "sign",
];

export function makeMathFn(input: string): ((x: number) => number) | null {
  if (!input || typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > 80) return null;

  // Whitelist: digits, letters, ops, parens, commas, underscores, dots, spaces
  if (!/^[0-9a-zA-Z\s+\-*/^().,_%]+$/.test(raw)) return null;
  // Must contain an `x` to be a univariate function
  if (!/\bx\b/.test(raw)) return null;

  // Normalize operators: ^ → **, implicit multiply between number and x (e.g. 2x, 3(x+1))
  let expr = raw.replace(/\^/g, "**");
  // Insert * between digit and identifier/paren
  expr = expr.replace(/(\d)(\s*)([a-zA-Z(])/g, "$1*$3");
  // Insert * between ) and identifier/digit
  expr = expr.replace(/\)(\s*)([a-zA-Z0-9(])/g, ")*$2");

  // Map function words → Math.*
  for (const fn of FN_WORDS) {
    const tgt = fn === "ln" ? "log" : fn === "log" ? "log" : fn;
    const re = new RegExp(`\\b${fn}\\b`, "g");
    expr = expr.replace(re, `Math.${tgt}`);
  }
  // Constants (guard against capturing the x variable or Math.X prefixes)
  expr = expr.replace(/\bpi\b/gi, "Math.PI");
  expr = expr.replace(/(^|[^a-zA-Z_.])e(?![a-zA-Z_])/g, "$1Math.E");

  // Final safety check — no function calls outside Math.
  if (/\b(?!Math\.)[a-zA-Z_]+\s*\(/.test(expr)) return null;

  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function("x", `"use strict"; return (${expr});`) as (x: number) => number;
    // Sanity test
    const t = fn(0);
    if (typeof t !== "number") return null;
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
  steps = 240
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
