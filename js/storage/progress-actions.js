import { reportError } from "../core/diagnostics.js";
import { announce, showStorageWarning, toast } from "../ui/feedback.js";
import { computeCourseCompletion, computeCourseReadiness, computeStreakUpdate } from "../logic/streak.js";
import { applyMistakeReview, buildMistakeEntry, normalizeMistakeTag } from "../logic/mistake-vault.js";
import { PREFS_KEY, THEME_KEY, getProgress, saveProgress } from "./progress-store.js";

/**
 * Persists progress while wiring the UI storage warning banner.
 * @param {any} data
 * @param {boolean} [skipSync]
 * @returns {boolean}
 */
export function persistProgress(data, skipSync) {
  return saveProgress(data, skipSync, showStorageWarning);
}

/**
 * Toggles completion state for a unit.
 * @param {string} courseCode
 * @param {number | string} unitNum
 * @returns {boolean}
 */
export function toggleUnitComplete(courseCode, unitNum) {
  const p = getProgress();
  const key = courseCode + "-U" + unitNum;
  if (p.completedUnits[key]) {
    delete p.completedUnits[key];
  } else {
    p.completedUnits[key] = new Date().toISOString();
    computeStreakUpdate(p);
  }
  persistProgress(p);
  if (window.CSPlatform && window.CSPlatform.haptic) {
    window.CSPlatform.haptic("light");
  }
  announce("Unit " + unitNum + (p.completedUnits[key] ? " marked complete." : " marked incomplete."));
  return !!p.completedUnits[key];
}

/**
 * Returns whether a unit is completed.
 * @param {string} courseCode
 * @param {number | string} unitNum
 * @returns {boolean}
 */
export function isUnitComplete(courseCode, unitNum) {
  return !!getProgress().completedUnits[courseCode + "-U" + unitNum];
}

/**
 * Toggles completion state for a practical experiment.
 * @param {string} courseCode
 * @param {number | string} expNo
 * @returns {boolean}
 */
export function toggleExperimentComplete(courseCode, expNo) {
  const p = getProgress();
  const key = courseCode + "-E" + expNo;
  if (p.completedExperiments[key]) delete p.completedExperiments[key];
  else {
    p.completedExperiments[key] = new Date().toISOString();
    computeStreakUpdate(p);
  }
  persistProgress(p);
  return !!p.completedExperiments[key];
}

/**
 * Returns whether a lab experiment is marked completed.
 * @param {string} courseCode
 * @param {number | string} expNo
 * @returns {boolean}
 */
export function isExperimentComplete(courseCode, expNo) {
  return !!getProgress().completedExperiments[courseCode + "-E" + expNo];
}

/**
 * Toggles read state for a study material item.
 * @param {string} matId
 * @returns {boolean}
 */
export function toggleMaterialRead(matId) {
  const p = getProgress();
  if (p.readMaterials[matId]) {
    delete p.readMaterials[matId];
  } else {
    p.readMaterials[matId] = new Date().toISOString();
    computeStreakUpdate(p);
  }
  persistProgress(p);
  announce(p.readMaterials[matId] ? "Material marked read." : "Material marked unread.");
  return !!p.readMaterials[matId];
}

/**
 * Returns whether a study material item is marked read.
 * @param {string} matId
 * @returns {boolean}
 */
export function isMaterialRead(matId) {
  return !!getProgress().readMaterials[matId];
}

/**
 * Records a unit MCQ attempt and updates activity streak.
 * @param {any} entry
 */
export function recordQuizAttempt(entry) {
  const p = getProgress();
  p.quizAttempts.unshift(entry);
  if (p.quizAttempts.length > 120) p.quizAttempts.length = 120;
  computeStreakUpdate(p);
  persistProgress(p);
}

/**
 * Records a revision test attempt and updates activity streak.
 * @param {any} entry
 */
export function recordRevisionAttempt(entry) {
  const p = getProgress();
  p.revisionAttempts.unshift(entry);
  if (p.revisionAttempts.length > 60) p.revisionAttempts.length = 60;
  computeStreakUpdate(p);
  persistProgress(p);
}

/**
 * Adds or updates a missed MCQ in the Mistake Vault.
 * @param {any} item
 */
export function recordMistake(item) {
  if (!item || !item.id) return;
  const p = getProgress();
  p.mistakeVault[item.id] = buildMistakeEntry(item, p.mistakeVault[item.id]);
  persistProgress(p);
}

/**
 * Tags a Mistake Vault entry (`Formula`, `Concept`, or `Silly Mistake`).
 * @param {string} qid
 * @param {string} tag
 */
export function tagMistake(qid, tag) {
  const p = getProgress();
  if (!p.mistakeVault[qid]) return;
  p.mistakeVault[qid].tag = normalizeMistakeTag(tag);
  persistProgress(p);
}

/**
 * Reviews a Mistake Vault item; graduates after 2 consecutive correct responses.
 * @param {string} qid
 * @param {boolean} correct
 * @param {number} [nextDays]
 * @returns {{graduated: boolean, entry?: any}}
 */
export function reviewMistake(qid, correct, nextDays) {
  const p = getProgress();
  const cur = p.mistakeVault[qid];
  if (!cur) return { graduated: false };
  const result = applyMistakeReview(cur, correct, nextDays);
  if (result.graduated) {
    delete p.mistakeVault[qid];
    computeStreakUpdate(p);
    persistProgress(p);
    toast("Graduated " + qid + " out of Mistake Vault!");
    return result;
  }
  if (result.entry) p.mistakeVault[qid] = result.entry;
  computeStreakUpdate(p);
  persistProgress(p);
  return result;
}

/**
 * Toggles a bookmark key (`unit:...`, `qb:...`, `mcq:...`).
 * @param {string} key
 * @returns {boolean}
 */
export function toggleBookmark(key) {
  const p = getProgress();
  if (p.bookmarks[key]) delete p.bookmarks[key];
  else p.bookmarks[key] = new Date().toISOString();
  persistProgress(p);
  const active = !!p.bookmarks[key];
  toast(active ? "Added to bookmarks" : "Removed from bookmarks");
  return active;
}

/**
 * Checks whether a key is bookmarked.
 * @param {string} key
 * @returns {boolean}
 */
export function isBookmarked(key) {
  return !!getProgress().bookmarks[key];
}

/**
 * Returns unit completion stats for a course.
 * @param {string} courseCode
 * @returns {{done: number, total: number, pct: number}}
 */
export function getCourseCompletion(courseCode) {
  return computeCourseCompletion(courseCode, getProgress(), window.CS_DATA);
}

/**
 * Returns composite exam readiness metrics for a course.
 * @param {string} courseCode
 * @returns {{score: number, compPct: number, avgQuiz: number, bestRev: number, nextAction: string}}
 */
export function getCourseReadiness(courseCode) {
  return computeCourseReadiness(courseCode, getProgress(), window.CS_DATA);
}

/**
 * Applies `light`, `dark`, or `high-contrast` theme and syncs native status bar.
 * @param {string} theme
 */
export function applyTheme(theme) {
  const valid = theme === "dark" || theme === "high-contrast" ? theme : "light";
  document.documentElement.setAttribute("data-theme", valid);
  try {
    localStorage.setItem(THEME_KEY, valid);
  } catch (e) {
    reportError("storage:theme", e);
    showStorageWarning("Could not save theme preference to browser storage.");
  }
  const btn = document.getElementById("themeToggle");
  if (btn) {
    const next = valid === "light" ? "dark" : valid === "dark" ? "high-contrast" : "light";
    btn.setAttribute("aria-label", "Switch theme (current: " + valid + ", next: " + next + ")");
    btn.textContent = valid === "light" ? "Dark" : valid === "dark" ? "Contrast" : "Light";
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", valid === "dark" ? "#12191c" : "#faf7f2");
  }
  if (window.CSPlatform && window.CSPlatform.syncStatusBar) {
    window.CSPlatform.syncStatusBar(valid);
  }
}

/**
 * Initializes document theme from saved preference or OS media query.
 */
export function initTheme() {
  let saved = "";
  try {
    const s = localStorage.getItem(THEME_KEY);
    if (s === "dark" || s === "light" || s === "high-contrast") saved = s;
  } catch (e) {
    reportError("storage:read-theme", e);
  }
  if (!saved) {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    saved = prefersDark ? "dark" : "light";
  }
  document.documentElement.setAttribute("data-theme", saved);
  applyTheme(saved);
}

/**
 * Reads display/reader preferences from `localStorage`.
 * @returns {{fontScale: string, dyslexia: boolean, reduceMotion: boolean, density: string, focusMode: boolean}}
 */
export function getPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw)
      return Object.assign(
        { fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false },
        JSON.parse(raw)
      );
  } catch (e) {
    reportError("storage:read-prefs", e);
  }
  return { fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false };
}

/**
 * Applies display/reader preferences to root attributes and persists to `localStorage`.
 * @param {any} [prefs]
 */
export function applyPrefs(prefs) {
  const p = Object.assign(
    { fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false },
    prefs || getPrefs()
  );
  document.documentElement.setAttribute("data-font-scale", p.fontScale);
  document.documentElement.setAttribute("data-dyslexia", p.dyslexia ? "true" : "false");
  document.documentElement.setAttribute("data-reduce-motion", p.reduceMotion ? "true" : "false");
  document.documentElement.setAttribute("data-density", p.density);
  document.documentElement.setAttribute("data-focus-mode", p.focusMode ? "true" : "false");
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch (e) {
    reportError("storage:prefs", e);
    showStorageWarning("Could not save reading preferences to browser storage.");
  }
  const focusChk = document.getElementById("prefFocusMode");
  if (focusChk instanceof HTMLInputElement) focusChk.checked = !!p.focusMode;
}

/**
 * Toggles Focus Reading Mode on or off.
 * @param {boolean} [forceVal]
 * @returns {boolean}
 */
export function toggleFocusMode(forceVal) {
  const p = getPrefs();
  p.focusMode = typeof forceVal === "boolean" ? forceVal : !p.focusMode;
  applyPrefs(p);
  toast(p.focusMode ? "Focus Reading Mode enabled" : "Focus Reading Mode off");
  return p.focusMode;
}
