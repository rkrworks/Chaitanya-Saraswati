import { describe, expect, it } from "vitest";
import {
  buildWeeklyMetrics,
  computeAttendanceTarget,
  formatBytes,
  marksToGradePoint,
  tokenOverlap
} from "../../js/logic/analytics.js";
import {
  buildAutoDrillPool,
  computeWeakUnits,
  getMaterialsForUnit,
  scoreQuizSubmission
} from "../../js/logic/quiz-engine.js";
import { assembleReviewQueue, getLocalDateKey, rankStudyUnits, seededRand } from "../../js/logic/daily-review.js";

describe("Analytics, grade point & attendance calculators", function () {
  it("maps marks to R26 grade points and letters accurately", function () {
    expect(marksToGradePoint(92)).toEqual({ gp: 10, letter: "O" });
    expect(marksToGradePoint(75)).toEqual({ gp: 8, letter: "A" });
    expect(marksToGradePoint(40)).toEqual({ gp: 4, letter: "P" });
    expect(marksToGradePoint(39)).toEqual({ gp: 0, letter: "F" });
  });

  it("computes safe-bunk allowance above 75% and catchup classes below 75%", function () {
    expect(computeAttendanceTarget(40, 32).safeBunk).toBe(2);
    const low = computeAttendanceTarget(40, 20);
    expect(low.pct).toBe(50);
    expect(low.need75).toBe(40);
    expect(low.need65).toBe(18);
  });

  it("computes Jaccard token overlap and byte formatting", function () {
    expect(tokenOverlap("Find eigen values of matrix", "Find eigen values of matrix")).toBe(1);
    expect(tokenOverlap("Quantum computing qubit", "Rolle calculus mean")).toBe(0);
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(2097152)).toBe("2.00 MB");
  });

  it("aggregates 7-day focus minutes and quiz accuracy metrics", function () {
    const fixedNow = new Date(2026, 11, 4, 12, 0, 0);
    const dToday = getLocalDateKey(fixedNow);
    const metrics = buildWeeklyMetrics(
      {
        pomodoro: {
          totalMinutes: 50,
          sessions: [{ course: "26MTC01", minutes: 50, date: dToday + "T10:00:00Z" }],
          byCourse: { "26MTC01": 50 }
        },
        quizAttempts: [{ course: "26MTC01", pct: 80, date: dToday + "T11:00:00Z" }],
        revisionAttempts: [{ course: "26MTC01", pct: 100, date: dToday + "T11:30:00Z" }]
      },
      [{ code: "26MTC01", title: "Calculus" }],
      fixedNow
    );
    expect(metrics.weekMinutesTotal).toBe(50);
    expect(metrics.weekQuizCount).toBe(2);
    expect(metrics.weekAvgAcc).toBe(90);
    expect(metrics.activeDaysCount).toBe(1);
  });
});

describe("Quiz engine, weak units & daily review planner", function () {
  it("computes weak units < 60% from both right and correct breakdown shapes", function () {
    const units = [
      { unit: 1, title: "U1" },
      { unit: 2, title: "U2" },
      { unit: 3, title: "U3" }
    ];
    const weak = computeWeakUnits("26MTC01", units, {
      quizAttempts: [{ course: "26MTC01", unitBreakdown: { 1: { right: 2, total: 5 }, 2: { right: 4, total: 5 } } }],
      revisionAttempts: [{ course: "26MTC01", unitBreakdown: { 3: { correct: 1, total: 5 } } }]
    });
    expect(
      weak.map(function (w) {
        return w.unit;
      })
    ).toEqual([3, 1]);
  });

  it("scores quiz submissions including confidence breakdown and wrong topics", function () {
    const res = scoreQuizSubmission(
      [
        { id: "Q1", unit: 1, topic: "Limits", options: ["a", "b"], answer: 0, explanation: "e" },
        { id: "Q2", unit: 2, topic: "Derivatives", options: ["a", "b"], answer: 1, explanation: "e" }
      ],
      { 0: 0, 1: 0 },
      { 0: "guess", 1: "sure" },
      true
    );
    expect(res.score).toBe(1);
    expect(res.pct).toBe(50);
    expect(res.wrongIds).toEqual(["Q2"]);
    expect(res.wrongTopics).toEqual(["Derivatives"]);
    expect(res.luckyGuesses).toEqual(["Limits"]);
    expect(res.confidentMistakes).toEqual(["Derivatives"]);
  });

  it("filters unit materials with 26ECC40 LabVIEW cross-link and Study Guide priority", function () {
    const mats = [
      { id: "1", course: "26ECC40", unit: "Unit V", category: "Notes", fileName: "u5.pdf" },
      { id: "2", course: "26ECC40", unit: "Unit V", category: "Study Guide", fileName: "sg5.pdf" },
      { id: "3", course: "26ECC41", unit: "Lab", category: "Lab Material", fileName: "labview.pptx" }
    ];
    const u5 = getMaterialsForUnit(mats, "26ECC40", 5, false);
    expect(
      u5.map(function (m) {
        return m.id;
      })
    ).toEqual(["2", "1", "3"]);
  });

  it("ranks study units and builds deterministic seeded Daily 5 / review queues", function () {
    const r1 = seededRand("CS-DAILY5-2026-12-04");
    const r2 = seededRand("CS-DAILY5-2026-12-04");
    expect(r1()).toBe(r2());

    const ranked = rankStudyUnits(
      [{ code: "26MTC01" }],
      { "26MTC01": { units: [{ unit: 1, title: "A", quickGlance: ["p1"], keyConcepts: ["Term: def"] }] } },
      { completedUnits: {}, quizAttempts: [{ course: "26MTC01", unit: 1, pct: 40 }] }
    );
    expect(ranked[0].risk).toBe(85);
    const plan = assembleReviewQueue(ranked, { mistakeVault: {}, flashcards: {} }, {}, 1000);
    expect(
      plan.queue.some(function (q) {
        return q.uid === "wu-26MTC01-U1";
      })
    ).toBe(true);
    expect(plan.counts.weakUnits).toBe(1);
  });

  it("builds bounded 10-question auto-drill pool from matching weak units", function () {
    const qs = Array.from({ length: 15 }, function (_, i) {
      return { id: "Q" + i, unit: (i % 3) + 1 };
    });
    const pool = buildAutoDrillPool(qs, [{ unit: 2 }]);
    expect(pool.length).toBeLessThanOrEqual(10);
    expect(
      pool.every(function (q) {
        return q.unit === 2;
      })
    ).toBe(true);
  });
});
