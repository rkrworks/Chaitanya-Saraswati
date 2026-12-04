/**
 * Fisher-Yates shuffle returning a new array without mutating the input.
 * @template T
 * @param {T[]} arr
 * @returns {T[]}
 */
export function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/**
 * Compute weak units (< 60% average score) sorted from lowest score to highest.
 * @param {string} code
 * @param {Array<Record<string, any>>} units
 * @param {Record<string, any>} progress
 * @returns {Array<{ unit: number, title: string, avg: number, attempts: number }>}
 */
export function computeWeakUnits(code, units, progress) {
  const p = progress || {};
  /** @type {Record<string, { unit: number, title: string, scores: number[] }>} */
  const byUnit = {};
  (units || []).forEach(function (u) {
    byUnit[String(u.unit)] = { unit: Number(u.unit), title: u.title, scores: [] };
  });
  const addBreakdown = function (/** @type {Record<string, any>} */ attempt) {
    if (!attempt || attempt.course !== code || !attempt.unitBreakdown) return;
    Object.keys(attempt.unitBreakdown).forEach(function (uKey) {
      const b = attempt.unitBreakdown[uKey];
      const rightCount = b ? Number(b.correct != null ? b.correct : b.right || 0) : 0;
      if (b && b.total > 0 && byUnit[String(uKey)]) {
        byUnit[String(uKey)].scores.push(Math.round((rightCount / b.total) * 100));
      }
    });
  };
  (p.quizAttempts || []).forEach(addBreakdown);
  (p.revisionAttempts || []).forEach(addBreakdown);

  const weak = Object.values(byUnit)
    .map(function (entry) {
      if (!entry.scores.length) return null;
      const avg = Math.round(
        entry.scores.reduce(function (s, v) {
          return s + v;
        }, 0) / entry.scores.length
      );
      return { unit: entry.unit, title: entry.title, avg: avg, attempts: entry.scores.length };
    })
    .filter(function (x) {
      return x !== null && x.avg < 60;
    });

  const nonNull = /** @type {Array<{ unit: number, title: string, avg: number, attempts: number }>} */ (weak);
  nonNull.sort(function (a, b) {
    return a.avg - b.avg || a.unit - b.unit;
  });
  return nonNull.slice(0, 3);
}

/**
 * Select up to 10 shuffled MCQs targeting the supplied weak-unit list.
 * @param {Array<Record<string, any>>} questions
 * @param {Array<{ unit: number }>} weakList
 * @returns {Array<Record<string, any>>}
 */
export function buildAutoDrillPool(questions, weakList) {
  if (!questions || !questions.length) return [];
  /** @type {Record<string, boolean>} */
  const unitSet = {};
  (weakList || []).forEach(function (w) {
    unitSet[String(w.unit)] = true;
  });
  const pool = questions.filter(function (q) {
    return unitSet[String(q.unit)];
  });
  const chosen = pool.length ? pool.slice() : questions.slice();
  return shuffleArray(chosen).slice(0, 10);
}

/**
 * Filter study materials belonging to a subject & unit number, Study Guides first.
 * @param {Array<Record<string, any>>} allMats
 * @param {string} code
 * @param {number} unitNum
 * @param {boolean} isLab
 * @returns {Array<Record<string, any>>}
 */
export function getMaterialsForUnit(allMats, code, unitNum, isLab) {
  const list = (allMats || []).filter(function (m) {
    const isLabViewCross =
      code === "26ECC40" &&
      unitNum === 5 &&
      (m.fileName === "labview.pptx" || m.fileName === "labview_myrio_my_DAQ.pptx");
    if (isLabViewCross) return true;
    if (m.course !== code) return false;
    const u = m.unit || "";
    if (unitNum === 1)
      return (
        u === "Unit I" ||
        u === "Unit I & II" ||
        u === "Units I–II" ||
        u.indexOf("Module 1") === 0 ||
        (isLab && u === "Lab")
      );
    if (unitNum === 2)
      return u === "Unit II" || u === "Unit I & II" || u === "Units I–II" || u.indexOf("Module 2") === 0;
    if (unitNum === 3) return u === "Unit III";
    if (unitNum === 4) return u === "Unit IV";
    if (unitNum === 5) return u === "Unit V";
    return false;
  });
  list.sort(function (a, b) {
    const ga = a.category === "Study Guide" ? 0 : 1;
    const gb = b.category === "Study Guide" ? 0 : 1;
    return ga - gb;
  });
  return list;
}

/**
 * Score a submitted list of MCQs given chosen option indices and confidence flags.
 * @param {Array<{ id: string, unit: number, topic: string, options: string[], answer: number, explanation: string }>} qs
 * @param {Record<number, number>} chosenByIdx
 * @param {Record<number, string>} confByIdx
 * @param {boolean} confidenceMode
 * @returns {{
 *   score: number,
 *   pct: number,
 *   wrongIds: string[],
 *   wrongTopics: string[],
 *   unitStats: Record<string, { right: number, total: number }>,
 *   luckyGuesses: string[],
 *   confidentMistakes: string[]
 * }}
 */
export function scoreQuizSubmission(qs, chosenByIdx, confByIdx, confidenceMode) {
  let score = 0;
  /** @type {string[]} */
  const wrongIds = [];
  /** @type {string[]} */
  const wrongTopicSet = [];
  /** @type {Record<string, { right: number, total: number }>} */
  const unitStats = {};
  /** @type {string[]} */
  const luckyGuesses = [];
  /** @type {string[]} */
  const confidentMistakes = [];

  qs.forEach(function (q, idx) {
    const chosen = typeof chosenByIdx[idx] === "number" ? chosenByIdx[idx] : -1;
    const conf = confByIdx[idx] || "sure";
    const uKey = String(q.unit || 1);
    if (!unitStats[uKey]) unitStats[uKey] = { right: 0, total: 0 };
    unitStats[uKey].total++;
    if (chosen === q.answer) {
      score++;
      unitStats[uKey].right++;
      if (confidenceMode && conf === "guess") luckyGuesses.push(q.topic);
    } else {
      wrongIds.push(q.id);
      if (q.topic && wrongTopicSet.indexOf(q.topic) === -1) wrongTopicSet.push(q.topic);
      if (confidenceMode && conf === "sure") confidentMistakes.push(q.topic);
    }
  });

  const pct = qs.length ? Math.round((score / qs.length) * 100) : 0;
  return {
    score: score,
    pct: pct,
    wrongIds: wrongIds,
    wrongTopics: wrongTopicSet,
    unitStats: unitStats,
    luckyGuesses: luckyGuesses,
    confidentMistakes: confidentMistakes
  };
}
