import { renderAudioBar } from "./audio-bar.js";

/**
 * Renders Lab Viva flash-drill card with speech readout support.
 * @param {HTMLElement | null} host
 * @param {string} code
 * @param {any} unitData
 */
export function renderVivaDrill(host, code, unitData) {
  if (!host || !unitData || !unitData.isLab || !unitData.experiments) return;
  const fmt = function (s) {
    return window.CS.formatMath(s, code);
  };
  /** @type {Array<{expNo: string | number, expTitle: string, q: string, points: string}>} */
  const items = [];
  unitData.experiments.forEach(function (ex) {
    (ex.viva || []).forEach(function (v) {
      items.push({
        expNo: ex.no,
        expTitle: ex.title,
        q: v,
        points: ex.procedure + " Key columns: " + ex.observationTemplate
      });
    });
  });
  let idx = 0;
  let revealed = false;
  let passed = 0;
  let totalGraded = 0;

  function draw() {
    if (!host || !items.length) return;
    const it = items[idx];
    host.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      "<h3>Lab Viva Flash-Drill (" +
      (idx + 1) +
      " / " +
      items.length +
      ")</h3>" +
      '<span class="badge badge--neutral mono">Score: ' +
      passed +
      " / " +
      totalGraded +
      "</span>" +
      "</div>" +
      '<div class="badge badge--accent">Exp ' +
      window.CS.escapeHtml(it.expNo) +
      ": " +
      fmt(it.expTitle) +
      "</div>" +
      '<p style="font-weight:600;font-size:1.0625rem">' +
      fmt(it.q) +
      "</p>" +
      (revealed
        ? '<div class="callout callout--ok"><strong>Expected Points:</strong> ' + fmt(it.points) + "</div>"
        : "") +
      '<div class="row-wrap">' +
      (!revealed
        ? '<button type="button" id="vivaRevealBtn" class="btn btn--sm btn--primary">Reveal Expected Points</button>'
        : '<button type="button" id="vivaGotBtn" class="btn btn--sm btn--primary">Got It</button>' +
          '<button type="button" id="vivaMissBtn" class="btn btn--sm btn--secondary">Need Review</button>') +
      '<button type="button" id="vivaNextBtn" class="btn btn--sm btn--secondary">Next Question</button>' +
      "</div>" +
      '<div id="vivaAudioMount" style="margin-top:8px"></div>' +
      "</div>";

    const audioMount = document.getElementById("vivaAudioMount");
    if (audioMount) {
      renderAudioBar(audioMount, [it.q + (revealed ? ". Expected points: " + it.points : "")], {
        label: "Read Viva Q"
      });
    }

    const revBtn = document.getElementById("vivaRevealBtn");
    if (revBtn)
      revBtn.addEventListener("click", function () {
        revealed = true;
        draw();
      });
    const gotBtn = document.getElementById("vivaGotBtn");
    if (gotBtn)
      gotBtn.addEventListener("click", function () {
        passed++;
        totalGraded++;
        revealed = false;
        idx = (idx + 1) % items.length;
        draw();
      });
    const missBtn = document.getElementById("vivaMissBtn");
    if (missBtn)
      missBtn.addEventListener("click", function () {
        totalGraded++;
        revealed = false;
        idx = (idx + 1) % items.length;
        draw();
      });
    const nextBtn = document.getElementById("vivaNextBtn");
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        revealed = false;
        idx = (idx + 1) % items.length;
        draw();
      });
  }
  draw();
}

/**
 * Returns HTML for an interactive lab observation spreadsheet table.
 * @param {any} ex
 * @param {number} idx
 * @returns {string}
 */
export function renderObservationSheetHtml(ex, idx) {
  const cols = ex.observationTemplate.split("|").map(function (c) {
    return c.trim();
  });
  const rows = [1, 2, 3]
    .map(function (r) {
      return (
        "<tr>" +
        cols
          .map(function (_col, ci) {
            return (
              '<td><input type="text" inputmode="decimal" class="text-input obs-cell" data-exp-idx="' +
              idx +
              '" data-row="' +
              r +
              '" data-col="' +
              ci +
              '" aria-label="Trial ' +
              r +
              " " +
              window.CS.escapeHtml(cols[ci]) +
              '" style="min-height:44px;padding:6px 8px"></td>'
            );
          })
          .join("") +
        "</tr>"
      );
    })
    .join("");
  return (
    '<details style="margin-top:8px">' +
    '<summary style="cursor:pointer;color:var(--action);font-weight:600;min-height:44px;display:flex;align-items:center">Interactive Lab Observation Sheet &amp; CSV Export</summary>' +
    '<div class="stack" style="margin-top:8px">' +
    '<div class="table-wrap"><table><caption>Exp ' +
    window.CS.escapeHtml(ex.no) +
    " Observation Table</caption><thead><tr>" +
    cols
      .map(function (c) {
        return '<th scope="col">' + window.CS.escapeHtml(c) + "</th>";
      })
      .join("") +
    "</tr></thead><tbody>" +
    rows +
    "</tbody></table></div>" +
    '<div class="row-wrap">' +
    '<button type="button" class="btn btn--sm btn--secondary" data-export-obs="' +
    idx +
    '">Download CSV</button>' +
    '<span class="muted mono" id="obsMean-' +
    idx +
    '" style="font-size:0.875rem">Enter numeric values to auto-compute column means</span>' +
    "</div>" +
    "</div>" +
    "</details>"
  );
}

/**
 * Wires mean computation and CSV download handlers on observation tables.
 * @param {HTMLElement} container
 * @param {string} code
 * @param {any[]} experiments
 */
export function wireObservationSheets(container, code, experiments) {
  container.querySelectorAll(".obs-cell").forEach(function (inp) {
    inp.addEventListener("input", function () {
      const idx = inp.getAttribute("data-exp-idx");
      const cells = Array.from(container.querySelectorAll('.obs-cell[data-exp-idx="' + idx + '"]'));
      const cols = experiments[Number(idx)].observationTemplate.split("|").length;
      /** @type {string[]} */
      const means = [];
      for (let c = 0; c < cols; c++) {
        const vals = cells
          .filter(function (el) {
            return Number(el.getAttribute("data-col")) === c;
          })
          .map(function (el) {
            return parseFloat(el instanceof HTMLInputElement ? el.value : "");
          })
          .filter(function (v) {
            return !isNaN(v);
          });
        if (vals.length) {
          const avg =
            vals.reduce(function (a, b) {
              return a + b;
            }, 0) / vals.length;
          means.push("Col " + (c + 1) + " mean: " + avg.toFixed(3));
        }
      }
      const out = document.getElementById("obsMean-" + idx);
      if (out) out.textContent = means.length ? means.join(" · ") : "Enter numeric values to auto-compute column means";
    });
  });

  container.querySelectorAll("[data-export-obs]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const idx = Number(btn.getAttribute("data-export-obs"));
      const ex = experiments[idx];
      const cols = ex.observationTemplate.split("|").map(function (c) {
        return '"' + c.trim().replace(/"/g, '""') + '"';
      });
      const lines = [cols.join(",")];
      for (let r = 1; r <= 3; r++) {
        /** @type {string[]} */
        const rowVals = [];
        for (let c = 0; c < cols.length; c++) {
          const el = container.querySelector(
            '.obs-cell[data-exp-idx="' + idx + '"][data-row="' + r + '"][data-col="' + c + '"]'
          );
          const val = el instanceof HTMLInputElement ? el.value : "";
          rowVals.push('"' + val.replace(/"/g, '""') + '"');
        }
        lines.push(rowVals.join(","));
      }
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = code + "-exp-" + ex.no + "-observations.csv";
      a.click();
      URL.revokeObjectURL(url);
      window.CS.toast("Exported observation CSV");
    });
  });
}
