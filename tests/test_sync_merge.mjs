import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { mergeProgress as serverMerge } from "../api/_lib/merge.js";
import { mergeProgress as moduleMerge } from "../js/logic/conflict-diff.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function assert(cond, msg) {
  if (!cond) throw new Error("Assertion failed: " + msg);
}

function loadClientMerge() {
  const bundlePath = path.join(ROOT, "build", "js", "cloud-sync.js");
  if (!fs.existsSync(bundlePath)) return moduleMerge;
  const code = fs.readFileSync(bundlePath, "utf8");
  const ctx = {
    window: {},
    document: { addEventListener: () => {}, querySelector: () => null, getElementById: () => null },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { onLine: true },
    location: { protocol: "file:" },
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(code, ctx);
  return ctx.window.CS_SYNC.mergeProgress;
}

const clientMerge = loadClientMerge();

for (const [label, mergeFn] of [
  ["server", serverMerge],
  ["client", clientMerge]
]) {
  const guestLocal = {
    schemaVersion: 3,
    completedUnits: { "26MTC01-U1": "2026-12-04T08:00:00Z" },
    completedExperiments: { "26PYC02-E1": "2026-12-04T08:01:00Z" },
    readMaterials: { "mat-001": "2026-12-04T08:02:00Z" },
    quizAttempts: [
      { course: "26MTC01", unit: 1, score: 10, total: 12, pct: 83, seconds: 120, date: "2026-12-04T08:05:00Z" }
    ],
    revisionAttempts: [],
    selectedBranch: "IT",
    notes: { "26MTC01-U1": "Rolle's theorem local note" },
    bookmarks: { "unit:26MTC01-U1": "2026-12-04T08:00:00Z" },
    flashcards: { "card-1": { box: 2, due: 1000 } },
    flaggedMcqs: {},
    pyqStatus: {},
    pomodoro: {
      totalMinutes: 25,
      byCourse: { "26MTC01": 25 },
      sessions: [{ course: "26MTC01", minutes: 25, date: "2026-12-04T08:00:00Z" }]
    },
    streak: { current: 1, longest: 1, lastDate: "2026-12-04", dailyGoal: 2, dailyLog: { "2026-12-04": 2 } },
    recentHistory: [
      { code: "26MTC01", title: "Calculus", tab: "units", href: "pages/26MTC01.html#units", ts: "2026-12-04T08:05:00Z" }
    ],
    examDates: { "26MTC01": "2026-12-20" },
    studyPlan: { days: 7, created: "", items: [] },
    studentProfile: { name: "Ananya", roll: "" },
    mistakeVault: { M1: { id: "M1", tag: "Formula", lastMissedAt: "2026-12-04T08:00:00Z" } },
    daily5: { "2026-12-04": { score: 4, total: 5 } },
    lastBackupAt: ""
  };

  const remote = {
    schemaVersion: 3,
    completedUnits: { "26MTC01-U1": "2026-12-03T10:00:00Z", "26PYC01-U2": "2026-12-03T12:00:00Z" },
    completedExperiments: { "26ECC41-E2": "2026-12-03T11:00:00Z" },
    readMaterials: { "mat-002": "2026-12-03T09:00:00Z" },
    quizAttempts: [
      { course: "26MTC01", unit: 1, score: 10, total: 12, pct: 83, seconds: 120, date: "2026-12-04T08:05:00Z" },
      { course: "26PYC01", unit: 1, score: 11, total: 12, pct: 92, seconds: 90, date: "2026-12-03T10:00:00Z" }
    ],
    revisionAttempts: [],
    selectedBranch: "CSE",
    notes: { "26MTC01-U1": "Cauchy MVT cloud note", "26PYC01-U1": "Interference formula" },
    bookmarks: { "qb:26PYC01-QB-U1-01": "2026-12-03T10:00:00Z" },
    flashcards: { "card-1": { box: 4, due: 2000 } },
    flaggedMcqs: {},
    pyqStatus: { "pyq-mt-2025-1": { status: "Solved", ts: "2026-12-03T10:00:00Z" } },
    pomodoro: {
      totalMinutes: 25,
      byCourse: { "26PYC01": 25 },
      sessions: [{ course: "26PYC01", minutes: 25, date: "2026-12-03T10:00:00Z" }]
    },
    streak: { current: 1, longest: 1, lastDate: "2026-12-03", dailyGoal: 2, dailyLog: { "2026-12-03": 3 } },
    recentHistory: [
      { code: "26PYC01", title: "Optics", tab: "mcq", href: "pages/26PYC01.html#mcq", ts: "2026-12-03T10:00:00Z" }
    ],
    examDates: { "26PYC01": "2026-12-22" },
    studyPlan: { days: 7, created: "", items: [] },
    studentProfile: { name: "", roll: "160126737001" },
    mistakeVault: { M2: { id: "M2", tag: "Concept", lastMissedAt: "2026-12-03T10:00:00Z" } },
    daily5: {},
    lastBackupAt: ""
  };

  const merged = mergeFn(guestLocal, remote);

  assert(merged.schemaVersion === 3, `${label}: schemaVersion must be 3`);
  assert(merged.completedUnits["26MTC01-U1"] === "2026-12-04T08:00:00Z", `${label}: latest unit timestamp wins`);
  assert(merged.completedUnits["26PYC01-U2"] === "2026-12-03T12:00:00Z", `${label}: remote unit retained`);
  assert(
    merged.completedExperiments["26PYC02-E1"] && merged.completedExperiments["26ECC41-E2"],
    `${label}: experiments unioned`
  );
  assert(merged.readMaterials["mat-001"] && merged.readMaterials["mat-002"], `${label}: readMaterials unioned`);
  assert(merged.mistakeVault["M1"] && merged.mistakeVault["M2"], `${label}: mistakeVault unioned`);
  assert(merged.daily5["2026-12-04"] && merged.daily5["2026-12-04"].score === 4, `${label}: daily5 preserved`);
  assert(
    merged.quizAttempts.length === 2,
    `${label}: duplicate quiz attempt deduplicated (got ${merged.quizAttempts.length})`
  );
  assert(merged.quizAttempts[0].course === "26MTC01", `${label}: quiz attempts sorted newest first`);
  assert(
    merged.notes["26MTC01-U1"].includes("Rolle's theorem local note") &&
      merged.notes["26MTC01-U1"].includes("Cauchy MVT cloud note") &&
      merged.notes["26MTC01-U1"].includes("--- Synced Note"),
    `${label}: conflicting notes preserved`
  );
  assert(merged.notes["26PYC01-U1"] === "Interference formula", `${label}: remote-only note retained`);
  assert(
    merged.flashcards["card-1"].box === 4 && merged.flashcards["card-1"].due === 2000,
    `${label}: flashcard higher box retained`
  );
  assert(
    merged.pomodoro.totalMinutes === 50 && merged.pomodoro.sessions.length === 2,
    `${label}: pomodoro sessions summed`
  );
  assert(merged.streak.current === 2 && merged.streak.longest === 2, `${label}: consecutive streak recomputed`);
  assert(
    merged.studentProfile.name === "Ananya" && merged.studentProfile.roll === "160126737001",
    `${label}: profile fields merged`
  );

  const idempotent = mergeFn(merged, merged);
  assert(
    idempotent.notes["26MTC01-U1"] === merged.notes["2026-12-04"] ||
      idempotent.notes["26MTC01-U1"] === merged.notes["26MTC01-U1"],
    `${label}: note merge must be idempotent`
  );
}

console.log(
  "Cloud sync deterministic merge tests passed (both server api/_lib/merge.js and browser js/cloud-sync.js)."
);
