import { describe, expect, it } from "vitest";
import {
  computeCourseCompletion,
  computeCourseReadiness,
  computeStreakUpdate,
  formatDateKey,
  getDailyGoalProgress
} from "../../js/logic/streak.js";
import { decodeResistor, isCardDue, nextLeitnerBox, scheduleCardState } from "../../js/logic/leitner.js";
import {
  applyMistakeReview,
  buildMistakeEntry,
  normalizeMistakeTag,
  selectDueMistakes
} from "../../js/logic/mistake-vault.js";
import { evalMathExpr } from "../../js/logic/math-eval.js";

describe("streak & readiness calculations", function () {
  it("formats local calendar date keys cleanly", function () {
    const dt = new Date(2026, 2, 5);
    expect(formatDateKey(dt)).toBe("2026-03-05");
  });

  it("increments consecutive streak days and resets after gaps", function () {
    const prog = {
      streak: { current: 1, longest: 1, lastDate: "2026-12-01", dailyGoal: 2, dailyLog: { "2026-12-01": 1 } }
    };
    computeStreakUpdate(prog, new Date(2026, 11, 2));
    expect(prog.streak.current).toBe(2);
    expect(prog.streak.longest).toBe(2);
    computeStreakUpdate(prog, new Date(2026, 11, 2));
    expect(prog.streak.current).toBe(2);
    expect(prog.streak.dailyLog["2026-12-02"]).toBe(2);
    computeStreakUpdate(prog, new Date(2026, 11, 5));
    expect(prog.streak.current).toBe(1);
    expect(prog.streak.longest).toBe(2);
  });

  it("tracks daily goal progress percentage and completion boolean", function () {
    const res = getDailyGoalProgress({ dailyGoal: 4, dailyLog: { "2026-12-04": 3 } }, "2026-12-04");
    expect(res).toEqual({ count: 3, goal: 4, met: false, pct: 75 });
    expect(getDailyGoalProgress({ dailyGoal: 2, dailyLog: { "2026-12-04": 5 } }, "2026-12-04").pct).toBe(100);
  });

  it("computes course completion and weighted composite readiness", function () {
    const csData = {
      units: { "26MTC01": { units: [{ unit: 1 }, { unit: 2 }, { unit: 3 }, { unit: 4 }, { unit: 5 }] } },
      courses: { courses: [{ code: "26MTC01", type: "Theory", unitCount: 5 }] }
    };
    const progress = {
      completedUnits: {
        "26MTC01-U1": "ts",
        "26MTC01-U2": "ts",
        "26MTC01-U3": "ts",
        "26MTC01-U4": "ts",
        "26MTC01-U5": "ts"
      },
      quizAttempts: [
        { course: "26MTC01", pct: 80 },
        { course: "26MTC01", pct: 100 }
      ],
      revisionAttempts: [{ course: "26MTC01", pct: 80 }]
    };
    expect(computeCourseCompletion("26MTC01", progress, csData)).toEqual({ done: 5, total: 5, pct: 100 });
    const ready = computeCourseReadiness("26MTC01", progress, csData);
    expect(ready.score).toBe(Math.round(100 * 0.4 + 90 * 0.35 + 80 * 0.25));
    expect(ready.nextAction).toContain("Exam ready");
  });
});

describe("Leitner flashcards & resistor decoder", function () {
  it("transitions boxes correctly across ratings and schedules future due timestamps", function () {
    expect(nextLeitnerBox(3, "again")).toBe(1);
    expect(nextLeitnerBox(3, "good")).toBe(4);
    expect(nextLeitnerBox(4, "easy")).toBe(5);
    const s = scheduleCardState({ box: 2 }, "good", 1000000);
    expect(s.box).toBe(3);
    expect(s.due).toBe(1000000 + 48 * 3600000);
    expect(isCardDue(s, 1000000 + 1000)).toBe(false);
    expect(isCardDue(s, s.due)).toBe(true);
  });

  it("decodes 4-band resistor values and tolerances", function () {
    expect(decodeResistor(1, 0, 2, 10)).toEqual({ ohms: 1000, formatted: "1 kΩ", tol: "±5%" });
    expect(decodeResistor(4, 7, 5, 11)).toEqual({ ohms: 4700000, formatted: "4.70 MΩ", tol: "±10%" });
    expect(decodeResistor(2, 2, 0, 0)).toEqual({ ohms: 22, formatted: "22 Ω", tol: "±20%" });
  });
});

describe("Mistake Vault spaced repetition", function () {
  it("creates, increments, schedules, and graduates mistakes after 2 consecutive passes", function () {
    expect(normalizeMistakeTag("Formula")).toBe("Formula");
    expect(normalizeMistakeTag("InvalidTag")).toBe("Concept");
    const entry = buildMistakeEntry(
      { id: "M-1", course: "26MTC01", unit: 2, question: "Q?", options: ["A", "B", "C", "D", "E"], answer: 1 },
      null,
      1000
    );
    expect(entry.options).toHaveLength(4);
    expect(entry.misses).toBe(1);
    const pass1 = applyMistakeReview(entry, true, 3, 2000);
    expect(pass1.graduated).toBe(false);
    expect(pass1.entry.streak).toBe(1);
    expect(pass1.entry.nextDueTs).toBe(2000 + 3 * 86400000);
    const pass2 = applyMistakeReview(pass1.entry, true, 7, 5000);
    expect(pass2.graduated).toBe(true);
  });

  it("resets streak on wrong review and sorts due entries earliest-first", function () {
    const miss = applyMistakeReview({ id: "M-2", streak: 1, misses: 1 }, false, 7, 10000);
    expect(miss.graduated).toBe(false);
    expect(miss.entry.streak).toBe(0);
    expect(miss.entry.intervalDays).toBe(1);
    const due = selectDueMistakes(
      {
        a: { id: "a", nextDueTs: 5000 },
        b: { id: "b", nextDueTs: 2000 },
        c: { id: "c", nextDueTs: 90000 }
      },
      10000
    );
    expect(
      due.map(function (x) {
        return x.id;
      })
    ).toEqual(["b", "a"]);
  });
});

describe("CSP-safe mathematical expression parser", function () {
  it("evaluates arithmetic, powers, constants, and math functions", function () {
    expect(evalMathExpr("x^2 - 4*x + 3", 5)).toBe(8);
    expect(evalMathExpr("2^3^2", 0)).toBe(512);
    expect(evalMathExpr("sqrt(9) + cos(0) - abs(-2)", 0)).toBe(2);
    expect(evalMathExpr("ln(e)", 0)).toBeCloseTo(1, 6);
  });

  it("rejects malformed or trailing syntax", function () {
    expect(function () {
      evalMathExpr("2 + 3 )", 0);
    }).toThrow();
    expect(function () {
      evalMathExpr("alert(1)", 0);
    }).toThrow();
  });
});
