import { escapeHtml, highlightMatch } from "./core/escape.js";
import { formatMath } from "./core/math-format.js";
import { fuzzyScore } from "./core/search.js";
import { initDiagnostics, reportError, setDiagnosticsToastHook } from "./core/diagnostics.js";
import { ensureMcqLoaded, ensureSearchIndex, ensureUnitLoaded, whenReady } from "./core/data-loader.js";
import { STORAGE_KEY, decodeSyncCode, encodeSyncCode, getProgress, getRootPrefix } from "./storage/progress-store.js";
import {
  applyPrefs,
  applyTheme,
  getCourseCompletion,
  getCourseReadiness,
  getPrefs,
  initTheme,
  isBookmarked,
  isExperimentComplete,
  isMaterialRead,
  isUnitComplete,
  persistProgress,
  recordMistake,
  recordQuizAttempt,
  recordRevisionAttempt,
  reviewMistake,
  tagMistake,
  toggleBookmark,
  toggleExperimentComplete,
  toggleFocusMode,
  toggleMaterialRead,
  toggleUnitComplete
} from "./storage/progress-actions.js";
import { announce, copyText, formatDuration, showStorageWarning, toast } from "./ui/feedback.js";
import { openCmdPalette, openShortcutsModal } from "./ui/command-palette.js";
import { initNav, renderInstallContainers } from "./ui/navigation.js";

setDiagnosticsToastHook(toast);
initDiagnostics();

window.CS = {
  escapeHtml: escapeHtml,
  formatMath: formatMath,
  getRootPrefix: getRootPrefix,
  getProgress: getProgress,
  saveProgress: persistProgress,
  toggleUnitComplete: toggleUnitComplete,
  isUnitComplete: isUnitComplete,
  toggleExperimentComplete: toggleExperimentComplete,
  isExperimentComplete: isExperimentComplete,
  toggleMaterialRead: toggleMaterialRead,
  isMaterialRead: isMaterialRead,
  recordQuizAttempt: recordQuizAttempt,
  recordRevisionAttempt: recordRevisionAttempt,
  recordMistake: recordMistake,
  tagMistake: tagMistake,
  reviewMistake: reviewMistake,
  toggleBookmark: toggleBookmark,
  isBookmarked: isBookmarked,
  getCourseCompletion: getCourseCompletion,
  getCourseReadiness: getCourseReadiness,
  encodeSyncCode: encodeSyncCode,
  decodeSyncCode: decodeSyncCode,
  formatDuration: formatDuration,
  fuzzyScore: fuzzyScore,
  highlightMatch: highlightMatch,
  whenReady: whenReady,
  ensureUnitLoaded: ensureUnitLoaded,
  ensureMcqLoaded: ensureMcqLoaded,
  ensureSearchIndex: ensureSearchIndex,
  toast: toast,
  announce: announce,
  reportError: reportError,
  showStorageWarning: showStorageWarning,
  copyText: copyText,
  applyTheme: applyTheme,
  getPrefs: getPrefs,
  applyPrefs: applyPrefs,
  toggleFocusMode: toggleFocusMode,
  renderInstallContainers: renderInstallContainers,
  openCmdPalette: openCmdPalette,
  openShortcutsModal: openShortcutsModal,
  STORAGE_KEY: STORAGE_KEY
};

if (typeof document !== "undefined") {
  initTheme();
  applyPrefs(getPrefs());
  document.addEventListener("DOMContentLoaded", initNav);
}
