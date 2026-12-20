import { escapeHtml, highlightMatch } from "../core/escape.js";
import { FEATURE_COMMANDS, enrichSearchText, fuzzyScore, getCourseShort } from "../core/search.js";
import { ensureSearchIndex } from "../core/data-loader.js";
import { getRootPrefix } from "../storage/progress-store.js";

/** @type {HTMLElement | null} */
let cmdkEl = null;
/** @type {HTMLElement | null} */
let shortcutsEl = null;
/** @type {Element | null} */
let lastFocused = null;
let cmdkActiveIdx = 0;

/**
 * Updates active item highlight inside Command Palette list.
 * @param {NodeListOf<Element>} items
 */
function updateCmdkActive(items) {
  items.forEach(function (el, i) {
    el.classList.toggle("is-active", i === cmdkActiveIdx);
  });
  if (items[cmdkActiveIdx]) items[cmdkActiveIdx].scrollIntoView({ block: "nearest" });
}

/**
 * Renders command palette search hits for a query string.
 * @param {string} query
 */
function renderCmdkResults(query) {
  const listEl = document.getElementById("cmdkResults");
  const statusEl = document.getElementById("cmdkStatus");
  if (!listEl || !statusEl) return;
  const root = getRootPrefix();
  const q = query.trim();
  if (q.length < 2) {
    const quick = FEATURE_COMMANDS.slice(0, 10);
    statusEl.textContent = "Quick Jumps & Feature Shortcuts (type 2+ chars to search all items)";
    cmdkActiveIdx = 0;
    listEl.innerHTML = quick
      .map(function (it, idx) {
        return (
          '<a class="cmdk-item' +
          (idx === 0 ? " is-active" : "") +
          '" href="' +
          root +
          it.h +
          '"><span><strong>' +
          escapeHtml(it.c) +
          "</strong> · " +
          escapeHtml(it.t) +
          '</span><span class="badge badge--neutral">' +
          escapeHtml(it.k) +
          "</span></a>"
        );
      })
      .join("");
    return;
  }

  ensureSearchIndex().then(function (index) {
    /** @type {Array<{item: any, score: number}>} */
    const scored = [];
    const fullList = FEATURE_COMMANDS.concat(index || []);
    for (let i = 0; i < fullList.length; i++) {
      const sc = fuzzyScore(enrichSearchText(fullList[i]), q);
      if (sc > 0) scored.push({ item: fullList[i], score: sc });
    }
    scored.sort(function (a, b) {
      return b.score - a.score;
    });
    const top = scored.slice(0, 15);
    statusEl.textContent = top.length + " top matches" + (scored.length > 15 ? " (of " + scored.length + ")" : "");
    cmdkActiveIdx = 0;
    if (!top.length) {
      listEl.innerHTML =
        '<div class="cmdk-item"><span class="muted">No results for "' + escapeHtml(q) + '".</span></div>';
      return;
    }
    listEl.innerHTML = top
      .map(function (row, idx) {
        const it = row.item;
        const short = getCourseShort(it.c);
        const showShort = short && short !== it.c;
        const title = it.t.length > 85 ? it.t.slice(0, 85) + "..." : it.t;
        return (
          '<a class="cmdk-item' +
          (idx === 0 ? " is-active" : "") +
          '" href="' +
          root +
          escapeHtml(it.h) +
          '">' +
          "<span>" +
          (showShort ? '<span class="subject-short">' + escapeHtml(short) + "</span> " : "") +
          "<strong>" +
          escapeHtml(it.c) +
          "</strong> · " +
          highlightMatch(title, q) +
          "</span>" +
          '<span class="badge badge--neutral">' +
          escapeHtml(it.k) +
          "</span>" +
          "</a>"
        );
      })
      .join("");
  });
}

/**
 * Opens the global Command Palette (`Ctrl+K` / `Cmd+K`).
 */
export function openCmdPalette() {
  lastFocused = document.activeElement;
  if (!cmdkEl) {
    cmdkEl = document.createElement("div");
    cmdkEl.id = "cmdkModal";
    cmdkEl.className = "modal-backdrop no-print";
    cmdkEl.setAttribute("role", "dialog");
    cmdkEl.setAttribute("aria-modal", "true");
    cmdkEl.setAttribute("aria-label", "Global command search");
    cmdkEl.innerHTML =
      '<div class="modal-dialog">' +
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
      "<strong>Quick Command Search</strong>" +
      '<button type="button" id="cmdkClose" class="btn btn--sm btn--secondary">Esc</button>' +
      "</div>" +
      '<label class="sr-only" for="cmdkInput">Search courses, units, questions, MCQs, and PYQs</label>' +
      '<input id="cmdkInput" class="search-input" type="search" placeholder="Search courses, units, formulas, MCQs, PYQs..." autocomplete="off">' +
      '<div id="cmdkStatus" class="muted" style="font-size:0.8125rem">Type 2+ characters to search across 600+ study items</div>' +
      '<div id="cmdkResults" class="cmdk-list"></div>' +
      "</div>";
    document.body.appendChild(cmdkEl);
    const closeEl = document.getElementById("cmdkClose");
    if (closeEl) closeEl.addEventListener("click", closeGlobalModals);
    cmdkEl.addEventListener("click", function (e) {
      if (e.target === cmdkEl) closeGlobalModals();
    });
    const inp = document.getElementById("cmdkInput");
    if (inp instanceof HTMLInputElement) {
      /** @type {ReturnType<typeof setTimeout> | null} */
      let timer = null;
      inp.addEventListener("input", function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          renderCmdkResults(inp.value);
        }, 100);
      });
      inp.addEventListener("keydown", function (e) {
        if (!cmdkEl) return;
        const items = cmdkEl.querySelectorAll(".cmdk-item");
        if (e.key === "ArrowDown" && items.length) {
          e.preventDefault();
          cmdkActiveIdx = (cmdkActiveIdx + 1) % items.length;
          updateCmdkActive(items);
        } else if (e.key === "ArrowUp" && items.length) {
          e.preventDefault();
          cmdkActiveIdx = (cmdkActiveIdx - 1 + items.length) % items.length;
          updateCmdkActive(items);
        } else if (e.key === "Enter" && items[cmdkActiveIdx] instanceof HTMLElement) {
          e.preventDefault();
          /** @type {HTMLElement} */ (items[cmdkActiveIdx]).click();
        }
      });
    }
  }
  cmdkEl.classList.add("open");
  const inp = document.getElementById("cmdkInput");
  if (inp instanceof HTMLInputElement) {
    inp.value = "";
    renderCmdkResults("");
    setTimeout(function () {
      inp.focus();
    }, 20);
  }
}

/**
 * Opens the keyboard shortcuts modal (`?`).
 */
export function openShortcutsModal() {
  lastFocused = document.activeElement;
  if (!shortcutsEl) {
    shortcutsEl = document.createElement("div");
    shortcutsEl.id = "shortcutsModal";
    shortcutsEl.className = "modal-backdrop no-print";
    shortcutsEl.setAttribute("role", "dialog");
    shortcutsEl.setAttribute("aria-modal", "true");
    shortcutsEl.setAttribute("aria-label", "Keyboard shortcuts");
    shortcutsEl.innerHTML =
      '<div class="modal-dialog">' +
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
      "<strong>Keyboard Shortcuts</strong>" +
      '<button type="button" id="scCloseBtn" class="btn btn--sm btn--secondary">Close</button>' +
      "</div>" +
      '<div class="table-wrap"><table><thead><tr><th scope="col">Key</th><th scope="col">Action</th></tr></thead><tbody>' +
      '<tr><th scope="row" class="mono">Ctrl+K / &#8984;K</th><td>Open global command search</td></tr>' +
      '<tr><th scope="row" class="mono">?</th><td>Open this shortcuts cheatsheet</td></tr>' +
      '<tr><th scope="row" class="mono">t</th><td>Cycle Light / Dark / High-Contrast theme</td></tr>' +
      '<tr><th scope="row" class="mono">1 – 4</th><td>Pick MCQ option A–D (inside MCQ Quiz)</td></tr>' +
      '<tr><th scope="row" class="mono">J / K</th><td>Jump next / previous MCQ question</td></tr>' +
      '<tr><th scope="row" class="mono">Ctrl+Enter</th><td>Submit MCQ Quiz</td></tr>' +
      '<tr><th scope="row" class="mono">Space</th><td>Flip active flashcard</td></tr>' +
      "</tbody></table></div>" +
      "</div>";
    document.body.appendChild(shortcutsEl);
    const scClose = document.getElementById("scCloseBtn");
    if (scClose) scClose.addEventListener("click", closeGlobalModals);
    shortcutsEl.addEventListener("click", function (e) {
      if (e.target === shortcutsEl) closeGlobalModals();
    });
  }
  shortcutsEl.classList.add("open");
  setTimeout(function () {
    const scClose = document.getElementById("scCloseBtn");
    if (scClose) scClose.focus();
  }, 20);
}

/**
 * Closes open command palette or shortcuts modals and restores focus.
 */
export function closeGlobalModals() {
  if (cmdkEl) cmdkEl.classList.remove("open");
  if (shortcutsEl) shortcutsEl.classList.remove("open");
  if (lastFocused instanceof HTMLElement) lastFocused.focus();
}

/**
 * Returns true if either Command Palette or Shortcuts modal is open.
 * @returns {boolean}
 */
export function isAnyGlobalModalOpen() {
  return !!((cmdkEl && cmdkEl.classList.contains("open")) || (shortcutsEl && shortcutsEl.classList.contains("open")));
}
