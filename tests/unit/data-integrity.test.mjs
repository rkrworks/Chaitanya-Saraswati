import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), "utf8"));
}

describe("R26 syllabus & MCQ dataset invariants", function () {
  it("preserves all 10 R26 courses totaling 20.5 credits", function () {
    const coursesDoc = readJson("data/courses.json");
    expect(coursesDoc.courses).toHaveLength(10);
    const totalCredits = coursesDoc.courses.reduce(function (s, c) {
      return s + Number(c.credits || 0);
    }, 0);
    expect(totalCredits).toBeCloseTo(20.5, 5);
  });

  it("validates 400 MCQs across all 10 courses with unique 4 options, valid units, and valid answers", function () {
    const coursesDoc = readJson("data/courses.json");
    let totalQuestions = 0;

    coursesDoc.courses.forEach(function (c) {
      const unitDoc = readJson(`data/units/${c.code}.json`);
      const validUnits = new Set(
        unitDoc.units.map(function (u) {
          return u.unit;
        })
      );
      const doc = readJson(`data/mcq/${c.code}.json`);
      const seenCourseIds = new Set();
      expect(doc.questions.length).toBeGreaterThanOrEqual(15);
      totalQuestions += doc.questions.length;
      doc.questions.forEach(function (q) {
        expect(seenCourseIds.has(q.id)).toBe(false);
        seenCourseIds.add(q.id);
        expect(validUnits.has(q.unit)).toBe(true);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(3);
      });
    });

    expect(totalQuestions).toBe(400);
  });

  it("verifies revision test pools total >= 225 questions and study materials index >= 180 files", function () {
    const revFiles = fs.readdirSync(path.join(ROOT, "data/revision")).filter(function (f) {
      return f.endsWith(".json");
    });
    let totalRev = 0;
    revFiles.forEach(function (f) {
      const doc = readJson(`data/revision/${f}`);
      totalRev += (doc.questions || []).length;
    });
    expect(totalRev).toBeGreaterThanOrEqual(225);

    const mats = readJson("data/materials/index.json");
    expect((mats.materials || []).length).toBeGreaterThanOrEqual(180);
  });
});
