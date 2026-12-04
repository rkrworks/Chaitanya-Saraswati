import { reportError } from "../core/diagnostics.js";

export const STORAGE_KEY = "cs_progress_v1";
export const THEME_KEY = "cs_theme_v1";
export const PREFS_KEY = "cs_prefs_v1";
export const POMO_KEY = "cs_pomo_state_v1";

/**
 * Resolves relative root prefix (`""` or `"../"`) for subpages.
 * @returns {string}
 */
export function getRootPrefix() {
  if (typeof document !== "undefined") {
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) {
      const href = icon.getAttribute("href") || "";
      if (href.indexOf("../") === 0) return "../";
    }
  }
  if (typeof location !== "undefined") {
    return location.pathname.indexOf("/pages/") !== -1 || location.pathname.indexOf("/legal/") !== -1 ? "../" : "";
  }
  return "";
}

/**
 * Returns default schema-v3 progress state.
 * @returns {Record<string, any>}
 */
export function defaultProgress() {
  return {
    schemaVersion: 3,
    completedUnits: {},
    completedExperiments: {},
    readMaterials: {},
    quizAttempts: [],
    revisionAttempts: [],
    selectedBranch: "IT",
    notes: {},
    bookmarks: {},
    flashcards: {},
    flaggedMcqs: {},
    pyqStatus: {},
    pomodoro: { totalMinutes: 0, byCourse: {}, sessions: [] },
    streak: { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
    recentHistory: [],
    examDates: {},
    studyPlan: { days: 7, created: "", items: [] },
    studentProfile: { name: "", roll: "" },
    mistakeVault: {},
    daily5: {},
    lastBackupAt: ""
  };
}

/**
 * Normalizes and migrates parsed progress object to schemaVersion 3.
 * @param {any} parsed
 * @returns {Record<string, any>}
 */
export function migrateProgress(parsed) {
  const base = defaultProgress();
  if (!parsed || typeof parsed !== "object") return base;
  const merged = Object.assign({}, base, parsed);
  merged.schemaVersion = 3;
  merged.completedUnits =
    parsed.completedUnits && typeof parsed.completedUnits === "object" ? parsed.completedUnits : {};
  merged.completedExperiments =
    parsed.completedExperiments && typeof parsed.completedExperiments === "object" ? parsed.completedExperiments : {};
  merged.readMaterials = parsed.readMaterials && typeof parsed.readMaterials === "object" ? parsed.readMaterials : {};
  merged.quizAttempts = Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [];
  merged.revisionAttempts = Array.isArray(parsed.revisionAttempts) ? parsed.revisionAttempts : [];
  merged.selectedBranch = parsed.selectedBranch || "IT";
  merged.notes = parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {};
  merged.bookmarks = parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {};
  merged.flashcards = parsed.flashcards && typeof parsed.flashcards === "object" ? parsed.flashcards : {};
  merged.flaggedMcqs = parsed.flaggedMcqs && typeof parsed.flaggedMcqs === "object" ? parsed.flaggedMcqs : {};
  merged.pyqStatus = parsed.pyqStatus && typeof parsed.pyqStatus === "object" ? parsed.pyqStatus : {};
  merged.pomodoro = Object.assign({ totalMinutes: 0, byCourse: {}, sessions: [] }, parsed.pomodoro || {});
  merged.streak = Object.assign(
    { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
    parsed.streak || {}
  );
  merged.recentHistory = Array.isArray(parsed.recentHistory) ? parsed.recentHistory : [];
  merged.examDates = parsed.examDates && typeof parsed.examDates === "object" ? parsed.examDates : {};
  merged.studyPlan = Object.assign({ days: 7, created: "", items: [] }, parsed.studyPlan || {});
  merged.studentProfile = Object.assign({ name: "", roll: "" }, parsed.studentProfile || {});
  merged.mistakeVault = parsed.mistakeVault && typeof parsed.mistakeVault === "object" ? parsed.mistakeVault : {};
  merged.daily5 = parsed.daily5 && typeof parsed.daily5 === "object" ? parsed.daily5 : {};
  merged.lastBackupAt = parsed.lastBackupAt || "";
  return merged;
}

/**
 * Formats a Date as local `YYYY-MM-DD`.
 * @param {Date} [dateObj]
 * @returns {string}
 */
export function todayStr(dateObj) {
  const d = dateObj || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

/**
 * Reads progress state from `localStorage`.
 * @returns {Record<string, any>}
 */
export function getProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrateProgress(JSON.parse(raw));
  } catch (e) {
    reportError("storage:read-progress", e);
  }
  return defaultProgress();
}

/**
 * Persists progress state to `localStorage`, native bridge storage, and emits `cs:progress-saved`.
 * @param {any} data
 * @param {boolean} [skipSync]
 * @param {(msg: string) => void} [onStorageWarn]
 * @returns {boolean}
 */
export function saveProgress(data, skipSync, onStorageWarn) {
  try {
    const migrated = migrateProgress(data);
    const payload = JSON.stringify(migrated);
    localStorage.setItem(STORAGE_KEY, payload);
    if (typeof window !== "undefined" && window.CSPlatform && window.CSPlatform.storage) {
      window.CSPlatform.storage.setItem(STORAGE_KEY, payload);
    }
    if (payload.length > 4000000 && typeof onStorageWarn === "function") {
      onStorageWarn("Local storage is above 80% capacity. Export a JSON backup from Progress Dashboard.");
    }
    if (!skipSync && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("cs:progress-saved", { detail: migrated }));
    }
    return true;
  } catch (e) {
    reportError("storage:save-progress", e);
    if (typeof onStorageWarn === "function") {
      if (e && typeof e === "object" && "name" in e && e.name === "QuotaExceededError") {
        onStorageWarn("Browser storage quota exceeded. Please export your progress JSON and clear old quiz history.");
      } else {
        onStorageWarn("Could not write study progress to browser storage.");
      }
    }
    return false;
  }
}

/**
 * Ordered 35-slot unit identifiers across Semester-1 courses.
 * @param {any} [csData]
 * @returns {string[]}
 */
export function getUnitSlotList(csData) {
  const dataRef = csData || (typeof window !== "undefined" ? window.CS_DATA : null);
  if (dataRef && dataRef.courses && dataRef.courses.courses) {
    const list = [];
    dataRef.courses.courses.forEach(function (c) {
      const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
      for (let i = 1; i <= count; i++) list.push(c.code + "-U" + i);
    });
    return list;
  }
  return [
    "26MTC01-U1",
    "26MTC01-U2",
    "26MTC01-U3",
    "26MTC01-U4",
    "26MTC01-U5",
    "26PYC01-U1",
    "26PYC01-U2",
    "26PYC01-U3",
    "26PYC01-U4",
    "26PYC01-U5",
    "26CSC01-U1",
    "26CSC01-U2",
    "26CSC01-U3",
    "26CSC01-U4",
    "26CSC01-U5",
    "26EGC01-U1",
    "26EGC01-U2",
    "26EGC01-U3",
    "26EGC01-U4",
    "26EGC01-U5",
    "26ECC40-U1",
    "26ECC40-U2",
    "26ECC40-U3",
    "26ECC40-U4",
    "26ECC40-U5",
    "26PYC02-U1",
    "26PYC02-U2",
    "26EGC02-U1",
    "26EGC02-U2",
    "26CSC02-U1",
    "26CSC02-U2",
    "26MEC02-U1",
    "26MEC02-U2",
    "26ECC41-U1",
    "26ECC41-U2"
  ];
}

/**
 * Encodes completed units into a compact `CS1-...` bitmask sync code.
 * @param {any} [progress]
 * @param {any} [csData]
 * @returns {string}
 */
export function encodeSyncCode(progress, csData) {
  const p = progress || getProgress();
  const slots = getUnitSlotList(csData);
  let mask = 0;
  for (let i = 0; i < slots.length; i++) {
    if (p.completedUnits[slots[i]]) mask += Math.pow(2, i);
  }
  return "CS1-" + mask.toString(36).toUpperCase().padStart(7, "0");
}

/**
 * Decodes a `CS1-...` sync code back into unit slot IDs, or `null` if invalid.
 * @param {string} code
 * @param {any} [csData]
 * @returns {string[] | null}
 */
export function decodeSyncCode(code, csData) {
  const clean = String(code || "")
    .trim()
    .toUpperCase();
  if (!/^CS1-[0-9A-Z]{1,8}$/.test(clean)) return null;
  const val = parseInt(clean.slice(4), 36);
  if (!isFinite(val) || val < 0) return null;
  const slots = getUnitSlotList(csData);
  const restored = [];
  let rem = val;
  for (let i = 0; i < slots.length; i++) {
    if (rem % 2 === 1) restored.push(slots[i]);
    rem = Math.floor(rem / 2);
  }
  return restored;
}
