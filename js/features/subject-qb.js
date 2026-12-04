/**
 * Render and filter the Question Bank panel for a subject page.
 * @param {HTMLElement|null} qbPanel
 * @param {string} code
 * @param {Record<string, any>} unitData
 * @returns {void}
 */
export function renderQbPanel(qbPanel, code, unitData) {
  if (!qbPanel) return;
  const panelEl = qbPanel;
  const esc = window.CS.escapeHtml;
  const fmt = function (/** @type {string} */ s) {
    return window.CS.formatMath(s, code);
  };
  /** @type {Array<Record<string, any>>} */
  const allQb = [];
  unitData.units.forEach(function (/** @type {Record<string, any>} */ u) {
    (u.questionBank || []).forEach(function (/** @type {Record<string, any>} */ q) {
      allQb.push(q);
    });
  });
  let qbUnit = "all";
  let qbDiff = "all";
  let qbOnlyStarred = false;

  function renderQb() {
    const filtered = allQb.filter(function (q) {
      const matchUnit = qbUnit === "all" || String(q.unit) === qbUnit;
      const matchDiff = qbDiff === "all" || q.difficulty === qbDiff;
      const matchBm = !qbOnlyStarred || window.CS.isBookmarked("qb:" + q.id);
      return matchUnit && matchDiff && matchBm;
    });
    const unitOpts =
      '<option value="all">All Units / Modules</option>' +
      unitData.units
        .map(function (/** @type {Record<string, any>} */ u) {
          return (
            '<option value="' +
            u.unit +
            '"' +
            (qbUnit === String(u.unit) ? " selected" : "") +
            ">Unit " +
            u.unit +
            "</option>"
          );
        })
        .join("");
    const diffOpts = ["all", "Easy", "Medium", "Hard"]
      .map(function (d) {
        return (
          '<option value="' +
          d +
          '"' +
          (qbDiff === d ? " selected" : "") +
          ">" +
          (d === "all" ? "All Difficulties" : d) +
          "</option>"
        );
      })
      .join("");

    panelEl.innerHTML =
      '<div class="filter-bar">' +
      '<label for="qbUnitSel" class="muted">Unit:</label><select id="qbUnitSel" class="select-input">' +
      unitOpts +
      "</select>" +
      '<label for="qbDiffSel" class="muted">Difficulty:</label><select id="qbDiffSel" class="select-input">' +
      diffOpts +
      "</select>" +
      '<button type="button" id="qbStarFilterBtn" class="btn btn--sm ' +
      (qbOnlyStarred ? "btn--primary" : "btn--secondary") +
      '" aria-pressed="' +
      (qbOnlyStarred ? "true" : "false") +
      '">Bookmarked Only</button>' +
      '<span class="muted mono" style="font-size:0.875rem">' +
      filtered.length +
      " questions</span>" +
      "</div>" +
      (filtered.length
        ? '<div class="stack">' +
          filtered
            .map(function (q) {
              const dBadge =
                q.difficulty === "Hard" ? "badge--err" : q.difficulty === "Medium" ? "badge--warn" : "badge--ok";
              const bmKey = "qb:" + q.id;
              const starred = window.CS.isBookmarked(bmKey);
              return (
                '<article class="card" id="qb-' +
                esc(q.id) +
                '">' +
                '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center">' +
                '<div class="row-wrap">' +
                '<span class="mono badge badge--neutral">' +
                esc(q.id) +
                "</span>" +
                '<span class="badge badge--accent">Unit ' +
                esc(q.unit) +
                " · " +
                esc(q.type) +
                "</span>" +
                '<span class="badge ' +
                dBadge +
                '">' +
                esc(q.difficulty) +
                "</span>" +
                '<span class="badge badge--neutral">source: ' +
                esc(q.source) +
                "</span>" +
                "</div>" +
                '<button type="button" class="btn btn--sm btn--secondary no-print" data-qb-bm="' +
                esc(bmKey) +
                '">' +
                (starred ? "Starred" : "Star") +
                "</button>" +
                "</div>" +
                '<p style="font-weight:500">' +
                fmt(q.question) +
                "</p>" +
                '<details><summary style="cursor:pointer;color:var(--action);font-weight:500;min-height:44px;display:flex;align-items:center">Show key approach / answer hint</summary><p class="muted" style="margin-top:8px">' +
                fmt(q.hint) +
                "</p></details>" +
                "</article>"
              );
            })
            .join("") +
          "</div>"
        : '<div class="callout callout--warn"><strong>No Question Bank items match your current filter.</strong><div style="margin-top:10px"><button type="button" id="qbResetFiltersBtn" class="btn btn--sm btn--secondary">Clear Filters</button></div></div>');

    const unitSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("qbUnitSel"));
    const diffSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("qbDiffSel"));
    const starBtn = document.getElementById("qbStarFilterBtn");
    const resetBtn = document.getElementById("qbResetFiltersBtn");
    if (unitSel)
      unitSel.addEventListener("change", function () {
        qbUnit = unitSel.value;
        window.CS.announce("Question bank filtered.");
        renderQb();
      });
    if (diffSel)
      diffSel.addEventListener("change", function () {
        qbDiff = diffSel.value;
        window.CS.announce("Question bank filtered.");
        renderQb();
      });
    if (starBtn)
      starBtn.addEventListener("click", function () {
        qbOnlyStarred = !qbOnlyStarred;
        renderQb();
      });
    if (resetBtn)
      resetBtn.addEventListener("click", function () {
        qbUnit = "all";
        qbDiff = "all";
        qbOnlyStarred = false;
        renderQb();
      });
    panelEl.querySelectorAll("[data-qb-bm]").forEach(function (b) {
      b.addEventListener("click", function () {
        window.CS.toggleBookmark(b.getAttribute("data-qb-bm") || "");
        renderQb();
      });
    });
  }
  renderQb();
}
