import { resolveMaterialHref } from "../core/search.js";

/**
 * Shared SVG status icons and worked-example / material card UI helpers for subject panels.
 */
export const CHECK_SVG =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M5 8.2l2 2 4-4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const CROSS_SVG =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

/**
 * Render a collapsible step-by-step worked example block.
 * @param {string} text
 * @param {(s: string) => string} fmt
 * @returns {string}
 */
export function renderWorkedSteps(text, fmt) {
  const parts = String(text || "")
    .split(/(?:\.\s+|\s*;\s*|\s*->\s*)/)
    .filter(function (s) {
      return s.trim().length > 0;
    });
  if (parts.length <= 1) {
    return '<div class="callout"><strong>Worked Example:</strong> ' + fmt(text) + "</div>";
  }
  return (
    '<div class="callout worked-stepper" data-step-idx="1">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
    "<strong>Worked Example (Step-by-Step)</strong>" +
    '<div class="row-wrap">' +
    '<button type="button" class="btn btn--sm btn--secondary step-next-btn">Next Step</button>' +
    '<button type="button" class="btn btn--sm btn--secondary step-all-btn">Show All</button>' +
    "</div>" +
    "</div>" +
    '<ol class="concept-list" style="margin-top:8px">' +
    parts
      .map(function (pt, idx) {
        return '<li class="worked-step"' + (idx > 0 ? " hidden" : "") + ">" + fmt(pt) + "</li>";
      })
      .join("") +
    "</ol>" +
    "</div>"
  );
}

/**
 * Wire step-by-step worked example buttons inside a DOM container.
 * @param {Element} container
 * @returns {void}
 */
export function wireWorkedSteppers(container) {
  container.querySelectorAll(".worked-stepper").forEach(function (box) {
    const steps = /** @type {HTMLElement[]} */ (Array.from(box.querySelectorAll(".worked-step")));
    let shown = 1;
    const nextBtn = /** @type {HTMLButtonElement|null} */ (box.querySelector(".step-next-btn"));
    const allBtn = /** @type {HTMLButtonElement|null} */ (box.querySelector(".step-all-btn"));
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (shown < steps.length) {
          steps[shown].hidden = false;
          shown++;
        }
        if (shown >= steps.length) nextBtn.disabled = true;
      });
    }
    if (allBtn) {
      allBtn.addEventListener("click", function () {
        steps.forEach(function (s) {
          s.hidden = false;
        });
        shown = steps.length;
        if (nextBtn) nextBtn.disabled = true;
      });
    }
  });
}

/**
 * Render a study material card inside a subject unit or resources panel.
 * @param {Record<string, any>} m
 * @param {string} readAttr
 * @returns {string}
 */
export function renderMaterialCardHtml(m, readAttr) {
  const esc = window.CS.escapeHtml;
  const mb =
    m.sizeBytes >= 1048576
      ? (m.sizeBytes / 1048576).toFixed(2) + " MB"
      : Math.max(1, Math.round(m.sizeBytes / 1024)) + " KB";
  const isRead = window.CS.isMaterialRead(m.id);
  const viewLabel = m.format === "PDF" ? "View PDF" : "Read Online";
  return (
    '<div class="glance-box">' +
    '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">' +
    '<div class="row-wrap"><span class="badge badge--accent">' +
    esc(m.unit) +
    '</span><span class="badge badge--neutral">' +
    esc(m.category) +
    "</span></div>" +
    '<span class="badge badge--neutral mono">' +
    esc(m.format) +
    " · " +
    mb +
    "</span>" +
    "</div>" +
    "<strong>" +
    esc(m.title) +
    "</strong>" +
    '<p class="muted" style="font-size:0.875rem;margin-top:4px">' +
    esc(m.topic) +
    "</p>" +
    '<div class="row-wrap no-print" style="margin-top:10px">' +
    (m.previewFile
      ? '<button type="button" class="btn btn--sm btn--primary" ' +
        readAttr +
        '="' +
        esc(m.id) +
        '">' +
        viewLabel +
        "</button>"
      : "") +
    '<a class="btn btn--sm btn--secondary" href="' +
    esc(resolveMaterialHref(m.file, m.remoteUrl)) +
    '" download="' +
    esc(m.fileName) +
    '">Download</a>' +
    '<button type="button" class="btn btn--sm ' +
    (isRead ? "btn--primary" : "btn--secondary") +
    '" data-toggle-mat-read="' +
    esc(m.id) +
    '" aria-pressed="' +
    (isRead ? "true" : "false") +
    '">' +
    (isRead ? "Read" : "Mark Read") +
    "</button>" +
    "</div>" +
    "</div>"
  );
}

/**
 * Render the Course Overview, CO–PO matrix, and CO Attainment self-tracker.
 * @param {HTMLElement|null} overviewPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Record<string, any>} unitData
 * @returns {void}
 */
export function renderOverview(overviewPanel, code, course, unitData) {
  if (!overviewPanel) return;
  const esc = window.CS.escapeHtml;
  const copoHead =
    '<tr><th scope="col">CO</th>' +
    course.copo.headers
      .map(function (/** @type {string} */ h) {
        return '<th scope="col" class="num">' + esc(h) + "</th>";
      })
      .join("") +
    "</tr>";
  const copoRows = course.copo.rows
    .map(function (/** @type {Record<string, any>} */ r) {
      return (
        '<tr><th scope="row" class="mono">' +
        esc(r.co) +
        "</th>" +
        r.vals
          .map(function (/** @type {string} */ v) {
            return '<td class="num">' + esc(v === "" ? "—" : v) + "</td>";
          })
          .join("") +
        "</tr>"
      );
    })
    .join("");

  const p = window.CS.getProgress();
  const quizzes = p.quizAttempts.filter(function (/** @type {Record<string, any>} */ a) {
    return a.course === code;
  });
  const coStats = course.outcomes.map(function (/** @type {string} */ o, /** @type {number} */ i) {
    const coLabel = "CO" + (i + 1);
    const unitMatch = quizzes.filter(function (/** @type {Record<string, any>} */ q) {
      return unitData.isLab ? true : Number(q.unit) === i + 1;
    });
    const avg = unitMatch.length
      ? Math.round(
          unitMatch.reduce(function (/** @type {number} */ s, /** @type {Record<string, any>} */ a) {
            return s + a.pct;
          }, 0) / unitMatch.length
        )
      : null;
    return { co: coLabel, desc: o, avg: avg };
  });

  overviewPanel.innerHTML =
    '<div class="stack-lg">' +
    '<div class="grid-2">' +
    '<div class="card"><h3>Course Objectives</h3><ol class="concept-list">' +
    course.objectives
      .map(function (/** @type {string} */ o) {
        return "<li>" + esc(o) + "</li>";
      })
      .join("") +
    "</ol></div>" +
    '<div class="card"><h3>Course Outcomes</h3><ul class="concept-list">' +
    course.outcomes
      .map(function (/** @type {string} */ o) {
        return "<li>" + esc(o) + "</li>";
      })
      .join("") +
    "</ul></div>" +
    "</div>" +
    '<div class="card"><h3>Prerequisite</h3><p class="muted">' +
    esc(course.prerequisite) +
    "</p></div>" +
    '<div class="stack">' +
    "<h3>CO–PO–PSO Articulation Matrix</h3>" +
    '<p class="muted" style="font-size:0.875rem">Correlation levels: 1 — Slightly, 2 — Moderately, 3 — Substantially.</p>' +
    '<div class="table-wrap"><table><caption>' +
    esc(course.code) +
    " CO–PO–PSO Articulation Matrix</caption><thead>" +
    copoHead +
    "</thead><tbody>" +
    copoRows +
    "</tbody></table></div>" +
    "</div>" +
    '<div class="card">' +
    "<h3>CO Attainment Self-Tracker</h3>" +
    '<div class="grid-3">' +
    coStats
      .map(function (/** @type {{ co: string, desc: string, avg: number|null }} */ st) {
        const cls = st.avg === null ? "badge--neutral" : st.avg >= 70 ? "badge--ok" : "badge--warn";
        const txt = st.avg === null ? "No quiz data" : st.avg + "% avg";
        return (
          '<div class="glance-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><strong class="mono">' +
          esc(st.co) +
          '</strong><span class="badge ' +
          cls +
          '">' +
          esc(txt) +
          '</span></div><p class="muted" style="font-size:0.875rem">' +
          esc(st.desc) +
          "</p></div>"
        );
      })
      .join("") +
    "</div>" +
    "</div>" +
    "</div>";
}
