import { describe, expect, it } from "vitest";
import {
  decodeSyncCode,
  defaultProgress,
  encodeSyncCode,
  getUnitSlotList,
  migrateProgress
} from "../../js/storage/progress-store.js";
import {
  applyConflictChoices,
  computeStreaks,
  detectSyncConflicts,
  mergeProgress
} from "../../js/logic/conflict-diff.js";

describe("Progress migration & CS1 bitmask sync code", function () {
  it("migrates legacy or partial objects to schemaVersion 3 safely", function () {
    const p = migrateProgress({ schemaVersion: 1, selectedBranch: "CSE", completedUnits: { "26MTC01-U1": "ts" } });
    expect(p.schemaVersion).toBe(3);
    expect(p.selectedBranch).toBe("CSE");
    expect(p.completedUnits["26MTC01-U1"]).toBe("ts");
    expect(p.mistakeVault).toEqual({});
    expect(migrateProgress("corrupt").schemaVersion).toBe(3);
  });

  it("roundtrips completed unit slots through CS1 sync codes and rejects malformed strings", function () {
    const p = defaultProgress();
    p.completedUnits["26MTC01-U1"] = "2026-12-01";
    p.completedUnits["26ECC41-U2"] = "2026-12-01";
    const slots = getUnitSlotList(null);
    expect(slots).toHaveLength(35);
    const code = encodeSyncCode(p, null);
    expect(code).toMatch(/^CS1-[0-9A-Z]+$/);
    const decoded = decodeSyncCode(code, null);
    expect(decoded).toContain("26MTC01-U1");
    expect(decoded).toContain("26ECC41-U2");
    expect(decodeSyncCode("INVALID-CODE", null)).toBeNull();
  });
});

describe("Cloud sync merge & conflict resolution", function () {
  it("computes consecutive streaks from daily logs", function () {
    expect(computeStreaks({ "2026-12-01": 1, "2026-12-02": 3, "2026-12-04": 1 })).toEqual({
      current: 1,
      longest: 2,
      lastDate: "2026-12-04"
    });
  });

  it("detects diverging notes, branches, profiles, and exam dates while ignoring subset edits", function () {
    const local = {
      notes: { "26MTC01-U1": "Local proof step", "26PYC01-U1": "Laser principle extended" },
      selectedBranch: "IT",
      studentProfile: { name: "Aarav", roll: "101" },
      examDates: { "26MTC01": "2026-12-20" }
    };
    const remote = {
      notes: { "26MTC01-U1": "Cloud derivation", "26PYC01-U1": "Laser principle" },
      selectedBranch: "CSE",
      studentProfile: { name: "Riya", roll: "102" },
      examDates: { "26MTC01": "2026-12-22" }
    };
    const conflicts = detectSyncConflicts(local, remote);
    expect(
      conflicts.map(function (c) {
        return c.id;
      })
    ).toEqual(["note:26MTC01-U1", "selectedBranch", "studentProfile", "examDate:26MTC01"]);

    const resolved = applyConflictChoices(local, remote, {
      "note:26MTC01-U1": "both",
      selectedBranch: "cloud",
      studentProfile: "local",
      "examDate:26MTC01": "cloud"
    });
    expect(resolved.notes["26MTC01-U1"]).toContain("Local proof step");
    expect(resolved.notes["26MTC01-U1"]).toContain("Cloud derivation");
    expect(resolved.selectedBranch).toBe("CSE");
    expect(resolved.studentProfile.name).toBe("Aarav");
    expect(resolved.examDates["26MTC01"]).toBe("2026-12-22");
  });

  it("merges flashcards by keeping highest Leitner box and latest due timestamp", function () {
    const merged = mergeProgress(
      { flashcards: { c1: { box: 4, due: 1000 } } },
      { flashcards: { c1: { box: 2, due: 5000 } } }
    );
    expect(merged.flashcards.c1).toEqual({ box: 4, due: 5000 });
  });
});
