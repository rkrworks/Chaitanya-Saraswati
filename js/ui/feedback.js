import { escapeHtml } from "../core/escape.js";
import { getRootPrefix } from "../storage/progress-store.js";

/** @type {HTMLElement | null} */
let liveEl = null;

/**
 * Announces a status string politely to screen readers.
 * @param {string} msg
 */
export function announce(msg) {
  if (typeof document === "undefined" || !document.body) return;
  if (!liveEl) {
    liveEl = document.getElementById("csLiveRegion");
    if (!liveEl) {
      liveEl = document.createElement("div");
      liveEl.id = "csLiveRegion";
      liveEl.className = "sr-only";
      liveEl.setAttribute("aria-live", "polite");
      liveEl.setAttribute("aria-atomic", "true");
      document.body.appendChild(liveEl);
    }
  }
  liveEl.textContent = "";
  setTimeout(function () {
    if (liveEl) liveEl.textContent = msg;
  }, 20);
}

/**
 * Displays a transient toast notification and announces it to assistive tech.
 * @param {string} msg
 */
export function toast(msg) {
  if (typeof document === "undefined" || !document.body) return;
  let host = document.getElementById("csToastHost");
  if (!host) {
    host = document.createElement("div");
    host.id = "csToastHost";
    host.className = "toast-container no-print";
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = msg;
  host.appendChild(el);
  announce(msg);
  setTimeout(function () {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 2500);
}

/**
 * Displays a persistent storage warning callout at the top of `<main>`.
 * @param {string} msg
 */
export function showStorageWarning(msg) {
  if (typeof document === "undefined") return;
  const main = document.getElementById("main");
  if (!main || document.getElementById("storageBanner")) return;
  const div = document.createElement("div");
  div.id = "storageBanner";
  div.className = "wrap no-print";
  div.style.marginTop = "16px";
  div.innerHTML =
    '<div class="callout callout--warn" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
    "<span>" +
    escapeHtml(msg) +
    "</span>" +
    '<a class="btn btn--sm btn--secondary" href="' +
    getRootPrefix() +
    'pages/progress.html">Open Backup Controls</a>' +
    "</div>";
  main.insertBefore(div, main.firstChild);
}

/**
 * Fallback clipboard copy using a temporary textarea.
 * @param {string} text
 * @param {string} [label]
 */
function fallbackCopy(text, label) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    toast((label || "Text") + " copied");
  } catch {
    toast("Copy failed — select manually");
  }
  document.body.removeChild(ta);
}

/**
 * Copies text to the system clipboard with toast feedback.
 * @param {string} text
 * @param {string} [label]
 */
export function copyText(text, label) {
  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(function () {
        toast((label || "Text") + " copied to clipboard");
      })
      .catch(function () {
        fallbackCopy(text, label);
      });
  } else {
    fallbackCopy(text, label);
  }
}

/**
 * Formats seconds as `Xm YYs`.
 * @param {number} sec
 * @returns {string}
 */
export function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + "m " + (s < 10 ? "0" : "") + s + "s";
}
