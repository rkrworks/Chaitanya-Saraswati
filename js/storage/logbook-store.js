const LOGBOOK_KEY = "cs_logbook_v1";

/**
 * Read practical lab logbook store from localStorage safely.
 * @returns {{ schema_version: number, studentName: string, studentRoll: string, courses: Record<string, Record<string, any>> }}
 */
export function readLogbookStore() {
  const empty = { schema_version: 1, studentName: "", studentRoll: "", courses: {} };
  try {
    const raw = localStorage.getItem(LOGBOOK_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return empty;
    return {
      schema_version: 1,
      studentName: String(parsed.studentName || ""),
      studentRoll: String(parsed.studentRoll || ""),
      courses: parsed.courses && typeof parsed.courses === "object" ? parsed.courses : {}
    };
  } catch (err) {
    if (window.CS && window.CS.reportError) window.CS.reportError("logbook:read", err);
    return empty;
  }
}

/**
 * Persist practical lab logbook store to localStorage.
 * @param {{ schema_version: number, studentName: string, studentRoll: string, courses: Record<string, Record<string, any>> }} store
 * @returns {boolean}
 */
export function saveLogbookStore(store) {
  try {
    localStorage.setItem(LOGBOOK_KEY, JSON.stringify(store));
    return true;
  } catch (err) {
    if (window.CS && window.CS.reportError) window.CS.reportError("logbook:save", err);
    if (window.CS && window.CS.showStorageWarning)
      window.CS.showStorageWarning("Could not save Lab Logbook entry to browser storage.");
    return false;
  }
}

/**
 * Persist a scroll-resume position per course and globally for Continue Studying.
 * @param {string} code
 * @param {string} tabName
 * @param {string} unitId
 * @param {number} scrollY
 * @returns {void}
 */
export function saveResumeState(code, tabName, unitId, scrollY) {
  try {
    const payload = {
      course: code,
      tab: tabName || "overview",
      unitId: unitId || "",
      scrollY: Math.max(0, Math.round(scrollY || 0)),
      ts: Date.now()
    };
    localStorage.setItem("cs_resume_reading_v1", JSON.stringify(payload));
    localStorage.setItem("cs_resume_reading_" + code, JSON.stringify(payload));
  } catch (e) {
    if (window.CS && window.CS.reportError) window.CS.reportError("storage:resume-reading", e);
  }
}

/**
 * Retrieve the last saved scroll-resume state for a course.
 * @param {string} code
 * @returns {{ course: string, tab: string, unitId: string, scrollY: number, ts: number }|null}
 */
export function getResumeState(code) {
  try {
    const raw = localStorage.getItem("cs_resume_reading_" + code);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
