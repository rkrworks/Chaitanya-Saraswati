export const LEITNER_HOURS = [0, 0.02, 12, 48, 120, 240];

/**
 * Computes next Leitner box (1..5) for a rating (`again` | `good` | `easy`).
 * @param {number} currentBox
 * @param {string} rate
 * @returns {number}
 */
export function nextLeitnerBox(currentBox, rate) {
  const cur = Math.max(1, Math.min(5, Number(currentBox) || 1));
  if (rate === "again") return 1;
  if (rate === "good") return Math.min(5, cur + 1);
  return Math.min(5, cur + 2);
}

/**
 * Schedules next box and due timestamp for a Leitner flashcard.
 * @param {any} existingState
 * @param {string} rate
 * @param {number} [nowMs]
 * @returns {{box: number, due: number}}
 */
export function scheduleCardState(existingState, rate, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const curBox = (existingState && existingState.box) || 1;
  const nextBox = nextLeitnerBox(curBox, rate);
  const hours = LEITNER_HOURS[nextBox] || 0.02;
  return { box: nextBox, due: now + hours * 3600000 };
}

/**
 * Returns whether a Leitner flashcard is due for review.
 * @param {any} state
 * @param {number} [nowMs]
 * @returns {boolean}
 */
export function isCardDue(state, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  return !state || !state.due || state.due <= now;
}

export const COLOR_BANDS = [
  { name: "Black", digit: 0, mult: 1 },
  { name: "Brown", digit: 1, mult: 10, tol: "±1%" },
  { name: "Red", digit: 2, mult: 100, tol: "±2%" },
  { name: "Orange", digit: 3, mult: 1000 },
  { name: "Yellow", digit: 4, mult: 10000 },
  { name: "Green", digit: 5, mult: 100000, tol: "±0.5%" },
  { name: "Blue", digit: 6, mult: 1000000, tol: "±0.25%" },
  { name: "Slate-7", digit: 7, mult: 10000000 },
  { name: "Grey", digit: 8, mult: 1 },
  { name: "White", digit: 9, mult: 1 },
  { name: "Gold", digit: -1, mult: 0.1, tol: "±5%" },
  { name: "Silver", digit: -1, mult: 0.01, tol: "±10%" }
];

/**
 * Decodes 4-band resistor color indices into resistance value and tolerance.
 * @param {number} b1
 * @param {number} b2
 * @param {number} multIdx
 * @param {number} tolIdx
 * @returns {{ohms: number, formatted: string, tol: string}}
 */
export function decodeResistor(b1, b2, multIdx, tolIdx) {
  const d1 = COLOR_BANDS[b1].digit;
  const d2 = COLOR_BANDS[b2].digit;
  const m = COLOR_BANDS[multIdx].mult;
  const tol = COLOR_BANDS[tolIdx].tol || "±20%";
  const ohms = (d1 * 10 + d2) * m;
  let formatted = ohms + " Ω";
  if (ohms >= 1e6) formatted = (ohms / 1e6).toFixed(2).replace(/\.00$/, "") + " MΩ";
  else if (ohms >= 1000) formatted = (ohms / 1000).toFixed(2).replace(/\.00$/, "") + " kΩ";
  return { ohms: ohms, formatted: formatted, tol: tol };
}
