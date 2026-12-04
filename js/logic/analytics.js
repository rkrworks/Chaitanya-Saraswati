/**
 * Tokenize text into lowercase alphanumeric words longer than 2 characters.
 * @param {string} str
 * @returns {string[]}
 */
export function tokenSet(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(function (w) {
      return w.length > 2;
    });
}

/**
 * Compute Jaccard token overlap ratio (0..1) between two question strings.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function tokenOverlap(a, b) {
  const sa = tokenSet(a);
  const sb = tokenSet(b);
  if (!sa.length || !sb.length) return 0;
  /** @type {Record<string, boolean>} */
  const setA = {};
  sa.forEach(function (w) {
    setA[w] = true;
  });
  /** @type {Record<string, boolean>} */
  const setB = {};
  sb.forEach(function (w) {
    setB[w] = true;
  });
  const keysA = Object.keys(setA);
  const keysB = Object.keys(setB);
  let inter = 0;
  keysA.forEach(function (w) {
    if (setB[w]) inter++;
  });
  const union = keysA.length + keysB.length - inter;
  return union ? inter / union : 0;
}

/**
 * Convert CBIT R26 percentage/total marks (0..100) to grade point & letter grade.
 * @param {number} total
 * @returns {{ gp: number, letter: string }}
 */
export function marksToGradePoint(total) {
  if (total >= 90) return { gp: 10, letter: "O" };
  if (total >= 80) return { gp: 9, letter: "A+" };
  if (total >= 70) return { gp: 8, letter: "A" };
  if (total >= 60) return { gp: 7, letter: "B+" };
  if (total >= 50) return { gp: 6, letter: "B" };
  if (total >= 45) return { gp: 5, letter: "C" };
  if (total >= 40) return { gp: 4, letter: "P" };
  return { gp: 0, letter: "F" };
}

/**
 * Compute attendance percentage and classes needed/safe-to-miss vs 75% / 65% rules.
 * @param {number} clsHeld
 * @param {number} clsAttended
 * @returns {{ held: number, att: number, pct: number, safeBunk: number, need75: number, need65: number }}
 */
export function computeAttendanceTarget(clsHeld, clsAttended) {
  const held = Math.max(1, Number(clsHeld) || 1);
  const att = Math.max(0, Math.min(held, Number(clsAttended) || 0));
  const pct = (att / held) * 100;
  const safeBunk = pct >= 75 ? Math.max(0, Math.floor(att / 0.75 - held)) : 0;
  const need75 = pct >= 75 ? 0 : Math.max(0, Math.ceil((0.75 * held - att) / 0.25));
  const need65 = pct >= 65 ? 0 : Math.max(0, Math.ceil((0.65 * held - att) / 0.35));
  return { held: held, att: att, pct: pct, safeBunk: safeBunk, need75: need75, need65: need65 };
}

/**
 * Format byte sizes into B / KB / MB strings.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return (bytes || 0) + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(2) + " MB";
}

/**
 * Compute 7-day focus minutes, per-course breakdown, and accuracy series.
 * @param {Record<string, any>} p
 * @param {Array<Record<string, any>>} courses
 * @param {Date} [nowDate]
 * @returns {{
 *   days: Array<{ iso: string, shortLabel: string, scores: number[], minutes: number, accuracy: number|null }>,
 *   barList: Array<{ code: string, title: string, minutes: number }>,
 *   maxBar: number,
 *   weekMinutesTotal: number,
 *   weekQuizCount: number,
 *   weekAvgAcc: number|null,
 *   activeDaysCount: number
 * }}
 */
export function buildWeeklyMetrics(p, courses, nowDate) {
  const now = nowDate || new Date();
  const cutoffMs = now.getTime() - 6 * 86400000;
  /** @type {Array<{ iso: string, shortLabel: string, scores: number[], minutes: number, accuracy: number|null }>} */
  const days = [];
  for (let di = 6; di >= 0; di--) {
    const dt = new Date(now.getTime() - di * 86400000);
    const iso =
      dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
    const shortLbl = dt.toLocaleDateString("en-US", { weekday: "short" });
    days.push({ iso: iso, shortLabel: shortLbl, scores: [], minutes: 0, accuracy: null });
  }
  /** @type {Record<string, { iso: string, shortLabel: string, scores: number[], minutes: number, accuracy: number|null }>} */
  const dayMap = {};
  days.forEach(function (d) {
    dayMap[d.iso] = d;
  });

  /** @type {Record<string, number>} */
  const courseMins = {};
  (courses || []).forEach(function (c) {
    courseMins[c.code] = 0;
  });
  const sessions = p.pomodoro && Array.isArray(p.pomodoro.sessions) ? p.pomodoro.sessions : [];
  const pomoMins = (p.pomodoro && p.pomodoro.totalMinutes) || 0;
  let weekMinutesTotal = 0;
  sessions.forEach(function (/** @type {Record<string, any>} */ s) {
    if (!s || !s.date) return;
    const t = Date.parse(s.date);
    if (!isNaN(t) && t >= cutoffMs - 86400000) {
      const m = Number(s.minutes) || 0;
      weekMinutesTotal += m;
      if (s.course) courseMins[s.course] = (courseMins[s.course] || 0) + m;
      const k = String(s.date).slice(0, 10);
      if (dayMap[k]) dayMap[k].minutes += m;
    }
  });
  if (weekMinutesTotal === 0 && pomoMins > 0 && p.pomodoro && p.pomodoro.byCourse) {
    Object.keys(p.pomodoro.byCourse).forEach(function (cCode) {
      const m = Number(p.pomodoro.byCourse[cCode]) || 0;
      courseMins[cCode] = (courseMins[cCode] || 0) + m;
      weekMinutesTotal += m;
    });
  }

  const allAttempts = (p.quizAttempts || []).concat(p.revisionAttempts || []);
  let weekQuizCount = 0;
  let weekScoreSum = 0;
  allAttempts.forEach(function (/** @type {Record<string, any>} */ a) {
    if (!a || !a.date) return;
    const k = String(a.date).slice(0, 10);
    if (dayMap[k]) {
      dayMap[k].scores.push(Number(a.pct) || 0);
      weekQuizCount += 1;
      weekScoreSum += Number(a.pct) || 0;
    }
  });
  days.forEach(function (d) {
    d.accuracy = d.scores.length
      ? Math.round(
          d.scores.reduce(function (x, y) {
            return x + y;
          }, 0) / d.scores.length
        )
      : null;
  });
  const weekAvgAcc = weekQuizCount ? Math.round(weekScoreSum / weekQuizCount) : null;

  const barList = (courses || [])
    .map(function (c) {
      return { code: c.code, title: c.title, minutes: courseMins[c.code] || 0 };
    })
    .sort(function (a, b) {
      return b.minutes - a.minutes;
    })
    .slice(0, 6);
  const maxBar = Math.max(
    10,
    barList.reduce(function (m, b) {
      return Math.max(m, b.minutes);
    }, 0)
  );
  const activeDaysCount = days.filter(function (d) {
    return d.minutes > 0 || d.scores.length > 0;
  }).length;

  return {
    days: days,
    barList: barList,
    maxBar: maxBar,
    weekMinutesTotal: weekMinutesTotal,
    weekQuizCount: weekQuizCount,
    weekAvgAcc: weekAvgAcc,
    activeDaysCount: activeDaysCount
  };
}
