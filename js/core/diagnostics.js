/** @type {Array<{scope: string, message: string, ts: string}>} */
const diagErrors = [];
/** @type {Record<string, boolean>} */
const diagNotified = {};
/** @type {((msg: string) => void) | null} */
let toastHook = null;

/**
 * Registers the toast callback used on first occurrence of an error scope.
 * @param {(msg: string) => void} fn
 */
export function setDiagnosticsToastHook(fn) {
  toastHook = typeof fn === "function" ? fn : null;
}

/**
 * Installs `window.CSDiagnostics` ring buffer accessor.
 */
export function initDiagnostics() {
  if (typeof window !== "undefined") {
    window.CSDiagnostics = {
      errors: diagErrors,
      maxEntries: 50,
      clear: function () {
        diagErrors.length = 0;
      }
    };
  }
}

/**
 * Records a non-silent runtime error in the diagnostics ring buffer.
 * @param {string} scope
 * @param {unknown} err
 */
export function reportError(scope, err) {
  const sc = String(scope || "runtime");
  const msg =
    err && typeof err === "object" && "message" in err && err.message
      ? String(err.message)
      : String(err || "Unexpected error");
  if (diagErrors.length >= 50) diagErrors.shift();
  diagErrors.push({ scope: sc, message: msg, ts: new Date().toISOString() });
  if (!diagNotified[sc]) {
    diagNotified[sc] = true;
    if (toastHook && typeof document !== "undefined" && document.body) {
      toastHook("Notice (" + sc + "): " + msg);
    }
  }
}
