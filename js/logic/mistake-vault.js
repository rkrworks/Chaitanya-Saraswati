const VALID_TAGS = { Formula: true, Concept: true, "Silly Mistake": true };

/**
 * Normalizes a mistake tag to one of the canonical values.
 * @param {string} tag
 * @returns {"Formula" | "Concept" | "Silly Mistake"}
 */
export function normalizeMistakeTag(tag) {
  return VALID_TAGS[tag] ? /** @type {"Formula" | "Concept" | "Silly Mistake"} */ (tag) : "Concept";
}

/**
 * Builds or updates a Mistake Vault record for a missed question.
 * @param {any} item
 * @param {any} existing
 * @param {number} [nowMs]
 * @returns {any}
 */
export function buildMistakeEntry(item, existing, nowMs) {
  const cur = existing || {};
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  return {
    id: item.id,
    course: item.course || cur.course || "",
    unit: Number(item.unit || cur.unit || 1),
    topic: item.topic || cur.topic || "",
    question: item.question || cur.question || "",
    options: Array.isArray(item.options) ? item.options.slice(0, 4) : cur.options || [],
    answer: typeof item.answer === "number" ? item.answer : cur.answer || 0,
    explanation: item.explanation || cur.explanation || "",
    tag: cur.tag || "Concept",
    streak: 0,
    misses: (cur.misses || 0) + 1,
    intervalDays: 1,
    nextDueTs: now + 86400000,
    lastMissedAt: new Date(now).toISOString()
  };
}

/**
 * Applies a review attempt to a Mistake Vault entry (graduates at 2 consecutive passes).
 * @param {any} entry
 * @param {boolean} correct
 * @param {number} [nextDays]
 * @param {number} [nowMs]
 * @returns {{graduated: boolean, entry?: any}}
 */
export function applyMistakeReview(entry, correct, nextDays, nowMs) {
  if (!entry) return { graduated: false };
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const next = Object.assign({}, entry);
  if (correct) {
    next.streak = (next.streak || 0) + 1;
    if (next.streak >= 2) {
      return { graduated: true };
    }
    const days = nextDays || 3;
    next.intervalDays = days;
    next.nextDueTs = now + days * 86400000;
  } else {
    next.streak = 0;
    next.misses = (next.misses || 0) + 1;
    next.intervalDays = 1;
    next.nextDueTs = now + 86400000;
    next.lastMissedAt = new Date(now).toISOString();
  }
  return { graduated: false, entry: next };
}

/**
 * Selects and sorts due Mistake Vault entries (earliest `nextDueTs` first).
 * @param {Record<string, any>} vault
 * @param {number} [nowMs]
 * @returns {any[]}
 */
export function selectDueMistakes(vault, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  return Object.values(vault || {})
    .filter(function (entry) {
      return !entry.nextDueTs || entry.nextDueTs <= now;
    })
    .sort(function (a, b) {
      return (a.nextDueTs || 0) - (b.nextDueTs || 0);
    });
}
