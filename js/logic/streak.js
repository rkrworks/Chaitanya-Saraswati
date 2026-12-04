/**
 * Pure date formatting in local calendar (`YYYY-MM-DD`).
 * @param {Date} dateObj
 * @returns {string}
 */
export function formatDateKey(dateObj) {
  const d = dateObj || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/**
 * Updates streak state in-place for a study activity occurring on `nowDate`.
 * @param {any} progress
 * @param {Date} [nowDate]
 * @returns {{current: number, longest: number, lastDate: string, dailyGoal: number, dailyLog: Record<string, number>}}
 */
export function computeStreakUpdate(progress, nowDate) {
  const ref = nowDate || new Date();
  const today = formatDateKey(ref);
  if (!progress.streak) {
    progress.streak = { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} };
  }
  if (!progress.streak.dailyLog) progress.streak.dailyLog = {};
  progress.streak.dailyLog[today] = (progress.streak.dailyLog[today] || 0) + 1;
  if (progress.streak.lastDate === today) return progress.streak;
  const yest = new Date(ref.getTime());
  yest.setDate(yest.getDate() - 1);
  const yStr = formatDateKey(yest);
  progress.streak.current = progress.streak.lastDate === yStr ? (progress.streak.current || 0) + 1 : 1;
  if (progress.streak.current > (progress.streak.longest || 0)) {
    progress.streak.longest = progress.streak.current;
  }
  progress.streak.lastDate = today;
  return progress.streak;
}

/**
 * Returns daily goal completion status for a date key.
 * @param {any} streak
 * @param {string} dateKey
 * @returns {{count: number, goal: number, met: boolean, pct: number}}
 */
export function getDailyGoalProgress(streak, dateKey) {
  const goal = Math.max(1, Number((streak && streak.dailyGoal) || 2));
  const count = Number((streak && streak.dailyLog && streak.dailyLog[dateKey]) || 0);
  const pct = Math.min(100, Math.round((count / goal) * 100));
  return { count: count, goal: goal, met: count >= goal, pct: pct };
}

/**
 * Computes unit completion count and percentage for a course.
 * @param {string} courseCode
 * @param {any} progress
 * @param {any} csData
 * @returns {{done: number, total: number, pct: number}}
 */
export function computeCourseCompletion(courseCode, progress, csData) {
  let total = 0;
  const uData = csData && csData.units && csData.units[courseCode];
  if (uData && uData.units) {
    total = uData.units.length;
  } else if (csData && csData.courses && csData.courses.courses) {
    const c = csData.courses.courses.find(function (x) {
      return x.code === courseCode;
    });
    total = c ? c.unitCount || (c.type === "Theory" ? 5 : 2) : 0;
  }
  let done = 0;
  const completed = (progress && progress.completedUnits) || {};
  for (let i = 1; i <= total; i++) {
    if (completed[courseCode + "-U" + i]) done++;
  }
  return { done: done, total: total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Computes composite readiness score (40% unit completion + 35% quiz avg + 25% best revision).
 * @param {string} courseCode
 * @param {any} progress
 * @param {any} csData
 * @returns {{score: number, compPct: number, avgQuiz: number, bestRev: number, nextAction: string}}
 */
export function computeCourseReadiness(courseCode, progress, csData) {
  const comp = computeCourseCompletion(courseCode, progress, csData);
  const quizzes = ((progress && progress.quizAttempts) || []).filter(function (a) {
    return a.course === courseCode;
  });
  const revs = ((progress && progress.revisionAttempts) || []).filter(function (a) {
    return a.course === courseCode;
  });
  const avgQuiz = quizzes.length
    ? Math.round(
        quizzes.reduce(function (s, a) {
          return s + a.pct;
        }, 0) / quizzes.length
      )
    : 0;
  const bestRev = revs.length
    ? Math.max.apply(
        null,
        revs.map(function (a) {
          return a.pct;
        })
      )
    : 0;
  const score = Math.round(comp.pct * 0.4 + avgQuiz * 0.35 + bestRev * 0.25);
  let nextAction;
  if (comp.done < comp.total) nextAction = "Complete remaining " + (comp.total - comp.done) + " unit(s)";
  else if (!quizzes.length) nextAction = "Take a Unit MCQ Quiz";
  else if (!revs.length) nextAction = "Attempt Full-Syllabus Revision Test";
  else if (score < 75) nextAction = "Retry missed topics in MCQ / Revision";
  else nextAction = "Exam ready — review Quick Glance";
  return { score: score, compPct: comp.pct, avgQuiz: avgQuiz, bestRev: bestRev, nextAction: nextAction };
}
