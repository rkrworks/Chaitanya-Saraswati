/**
 * Format local YYYY-MM-DD calendar date key for Daily 5 and review queues.
 * @param {Date} [nowDate]
 * @returns {string}
 */
export function getLocalDateKey(nowDate) {
  const d = nowDate || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/**
 * Deterministic PRNG seeded from a string (used for Daily 5 selection).
 * @param {string} seedStr
 * @returns {() => number}
 */
export function seededRand(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function () {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rank theory syllabus units from highest study risk to lowest.
 * @param {Array<Record<string, any>>} theoryCourses
 * @param {Record<string, any>} unitsMap
 * @param {Record<string, any>} prog
 * @returns {Array<{ course: string, unitObj: Record<string, any>, avg: number|null, done: boolean, risk: number }>}
 */
export function rankStudyUnits(theoryCourses, unitsMap, prog) {
  /** @type {Array<{ course: string, unitObj: Record<string, any>, avg: number|null, done: boolean, risk: number }>} */
  const rankedUnits = [];
  const p = prog || {};
  (theoryCourses || []).forEach(function (c) {
    const uData = unitsMap && unitsMap[c.code];
    if (!uData || !uData.units) return;
    uData.units.forEach(function (/** @type {Record<string, any>} */ u) {
      const done = !!(p.completedUnits && p.completedUnits[c.code + "-U" + u.unit]);
      const attempts = (p.quizAttempts || []).filter(function (/** @type {Record<string, any>} */ a) {
        return a.course === c.code && Number(a.unit) === Number(u.unit);
      });
      const avg = attempts.length
        ? Math.round(
            attempts.reduce(function (/** @type {number} */ s, /** @type {Record<string, any>} */ a) {
              return s + Number(a.pct || 0);
            }, 0) / attempts.length
          )
        : null;
      let risk = 0;
      if (avg !== null && avg < 70) risk += 100 - avg;
      else if (avg === null) risk += 35;
      if (!done) risk += 25;
      rankedUnits.push({ course: c.code, unitObj: u, avg: avg, done: done, risk: risk });
    });
  });
  rankedUnits.sort(function (a, b) {
    return b.risk - a.risk;
  });
  return rankedUnits;
}

/**
 * Assemble the bounded unified daily review queue (Mistake Vault + Flashcards + Weak Units + MCQs).
 * @param {Array<{ course: string, unitObj: Record<string, any>, avg: number|null, done: boolean, risk: number }>} rankedUnits
 * @param {Record<string, any>} prog
 * @param {Record<string, { questions?: Array<Record<string, any>> }>} mcqPools
 * @param {number} [nowMs]
 * @returns {{ queue: Array<Record<string, any>>, counts: { mistakes: number, flashcards: number, weakUnits: number } }}
 */
export function assembleReviewQueue(rankedUnits, prog, mcqPools, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const p = prog || {};
  /** @type {Array<Record<string, any>>} */
  const queue = [];

  const vaultAll = Object.values(p.mistakeVault || {});
  vaultAll.sort(function (a, b) {
    return (a.nextDueTs || 0) - (b.nextDueTs || 0);
  });
  vaultAll.slice(0, 5).forEach(function (m) {
    queue.push({
      uid: "mv-" + m.id,
      source: "Mistake Vault",
      sourceId: m.id,
      kind: Array.isArray(m.options) && m.options.length ? "mcq" : "card",
      course: m.course,
      unit: m.unit,
      prompt: m.question,
      options: m.options || [],
      answer: typeof m.answer === "number" ? m.answer : 0,
      explanation: m.explanation || "",
      back: m.explanation || "Review core concept for Unit " + m.unit
    });
  });

  /** @type {Array<Record<string, any>>} */
  const flashDue = [];
  const flashState = p.flashcards || {};
  rankedUnits.forEach(function (ru) {
    const u = ru.unitObj;
    (u.quickGlance || []).slice(0, 2).forEach(function (/** @type {string} */ g, /** @type {number} */ i) {
      const fid = ru.course + "-U" + u.unit + "-QG-" + i;
      const st = flashState[fid];
      if (!st || !st.due || st.due <= now) {
        flashDue.push({
          uid: "fc-" + fid,
          source: "Leitner Flashcard",
          sourceId: fid,
          kind: "card",
          course: ru.course,
          unit: u.unit,
          prompt: ru.course + " · Unit " + u.unit + " Recall Point #" + (i + 1),
          back: g
        });
      }
    });
  });
  flashDue.slice(0, 5).forEach(function (c) {
    queue.push(c);
  });

  rankedUnits.slice(0, 3).forEach(function (ru) {
    const kc = (ru.unitObj.keyConcepts || [])[0];
    if (kc) {
      const splitIdx = kc.indexOf(":");
      const unitNum = ru.unitObj && ru.unitObj.unit;
      const front =
        splitIdx > 0 && splitIdx < 48 ? kc.slice(0, splitIdx) : ru.course + " Unit " + unitNum + " Key Concept";
      const back = splitIdx > 0 && splitIdx < 48 ? kc.slice(splitIdx + 1).trim() : kc;
      queue.push({
        uid: "wu-" + ru.course + "-U" + unitNum,
        source: ru.avg !== null ? "Weak Unit (" + ru.avg + "%)" : "Priority Unit",
        sourceId: ru.course + "-U" + unitNum + "-KC-0",
        kind: "card",
        course: ru.course,
        unit: unitNum,
        prompt: front,
        back: back
      });
    }
  });

  Object.keys(mcqPools || {}).forEach(function (code) {
    const pool = mcqPools[code];
    const qs = (pool && pool.questions) || [];
    if (!qs.length) return;
    const targetUnit = rankedUnits.find(function (r) {
      return r.course === code;
    });
    const matched = qs.filter(function (q) {
      return !targetUnit || Number(q.unit) === Number(targetUnit.unitObj.unit);
    });
    const pickList = matched.length ? matched : qs;
    pickList.slice(0, 2).forEach(function (q) {
      if (
        queue.some(function (x) {
          return x.sourceId === q.id;
        })
      )
        return;
      queue.push({
        uid: "mcq-" + q.id,
        source: "Weak-Unit Practice",
        sourceId: q.id,
        kind: "mcq",
        course: code,
        unit: q.unit,
        prompt: q.question,
        options: q.options || [],
        answer: q.answer,
        explanation: q.explanation || ""
      });
    });
  });

  return {
    queue: queue.slice(0, 14),
    counts: {
      mistakes: vaultAll.length,
      flashcards: flashDue.length,
      weakUnits: rankedUnits.filter(function (r) {
        return r.avg !== null && r.avg < 70;
      }).length
    }
  };
}
