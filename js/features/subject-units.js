import { getMaterialsForUnit } from "../logic/quiz-engine.js";
import { renderMaterialCardHtml, renderWorkedSteps, wireWorkedSteppers } from "./subject-overview.js";

/**
 * Render the Subject Units, Experiments, Personal Notes, and mounted Study Tools/Simulators.
 * @param {HTMLElement|null} unitsPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Record<string, any>} unitData
 * @param {Array<Record<string, any>>} allMats
 * @returns {void}
 */
export function renderUnitsPanel(unitsPanel, code, course, unitData, allMats) {
  if (!unitsPanel) return;
  const panelEl = unitsPanel;
  const esc = window.CS.escapeHtml;
  const fmt = function (/** @type {string} */ s) {
    return window.CS.formatMath(s, code);
  };
  const p = window.CS.getProgress();
  const tocLinks = unitData.units
    .map(function (/** @type {Record<string, any>} */ u) {
      return '<a class="unit-toc-link" href="#unit-' + u.unit + '">Unit ' + u.unit + "</a>";
    })
    .concat(
      unitData.isLab
        ? ['<a class="unit-toc-link" href="#lab-experiments">Lab Manual (' + unitData.experiments.length + ")</a>"]
        : []
    );

  let html = '<div class="stack-lg">';
  html +=
    '<nav class="unit-toc no-print" aria-label="Unit quick navigation">' +
    '<span class="muted" style="font-size:0.875rem;font-weight:600">Jump to:</span>' +
    tocLinks.join("") +
    "</nav>";

  html += '<div id="fcMount"></div>';
  if (code === "26MTC01" || code === "26PYC01" || code === "26ECC40") {
    html += '<div id="formulaMount"></div>';
  }
  if (code === "26CSC01" || code === "26CSC02") {
    html += '<div id="cPlayMount"></div>';
  }
  if (code === "26MEC02") {
    html += '<div id="acadMount"></div>';
  }
  if (code === "26ECC40" || code === "26ECC41") {
    html += '<div id="elecCalcMount"></div>';
  }
  if (code === "26EGC01") {
    html += '<div id="wpmMount"></div>';
  }
  html += '<div id="simMount"></div>';

  unitData.units.forEach(function (/** @type {Record<string, any>} */ u) {
    const done = window.CS.isUnitComplete(code, u.unit);
    const bmKey = "unit:" + code + "-U" + u.unit;
    const bmed = window.CS.isBookmarked(bmKey);
    const noteKey = code + "-U" + u.unit;
    const noteVal = p.notes[noteKey] || "";
    const uMats = getMaterialsForUnit(allMats, code, Number(u.unit), !!unitData.isLab);
    const matsHtml = uMats.length
      ? '<details class="card no-print" open style="padding:14px">' +
        '<summary style="cursor:pointer;font-weight:600;color:var(--action)">Unit Study Materials &amp; Notes (' +
        uMats.length +
        ")</summary>" +
        '<div id="unitMatReader-' +
        u.unit +
        '" hidden style="margin-top:10px"></div>' +
        '<div class="grid-2" style="margin-top:10px">' +
        uMats
          .map(function (m) {
            return renderMaterialCardHtml(m, 'data-unit-read="' + u.unit + '" data-mat-id');
          })
          .join("") +
        "</div>" +
        "</details>"
      : "";

    html +=
      '<article class="card" id="unit-' +
      u.unit +
      '">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
      "<h3>" +
      esc(u.title) +
      "</h3>" +
      '<div class="row-wrap no-print">' +
      '<button type="button" class="btn btn--sm btn--secondary" data-share-unit="' +
      u.unit +
      '">Share Card</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-bm="' +
      esc(bmKey) +
      '" aria-pressed="' +
      (bmed ? "true" : "false") +
      '">' +
      (bmed ? "Starred" : "Star") +
      "</button>" +
      '<button type="button" class="btn btn--sm ' +
      (done ? "btn--primary" : "btn--secondary") +
      '" data-complete-unit="' +
      u.unit +
      '">' +
      (done ? "Completed" : "Mark Unit Complete") +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div id="unitAudioMount-' +
      u.unit +
      '" class="no-print"></div>' +
      '<p class="muted" style="font-size:0.9375rem"><strong>Syllabus topics:</strong> ' +
      fmt(u.syllabusTopics) +
      "</p>" +
      '<p class="measure">' +
      fmt(u.summary) +
      "</p>" +
      '<div><h4 style="margin-bottom:8px">Key Concepts &amp; Formulas</h4><ul class="concept-list">' +
      u.keyConcepts
        .map(function (/** @type {string} */ k) {
          return "<li>" + fmt(k) + "</li>";
        })
        .join("") +
      "</ul></div>" +
      renderWorkedSteps(u.workedExample, fmt) +
      '<div class="glance-box"><h4>Quick Glance (Recall Points)</h4><ul>' +
      u.quickGlance
        .map(function (/** @type {string} */ g) {
          return "<li>" + fmt(g) + "</li>";
        })
        .join("") +
      "</ul></div>" +
      matsHtml +
      '<details class="no-print">' +
      '<summary style="cursor:pointer;color:var(--action);font-weight:600;min-height:44px;display:flex;align-items:center">Personal Notes Pad (Autosaved)' +
      (noteVal ? " · Saved" : "") +
      "</summary>" +
      '<div class="stack" style="margin-top:8px">' +
      '<label for="note-' +
      esc(noteKey) +
      '" class="sr-only">Personal notes for Unit ' +
      u.unit +
      "</label>" +
      '<textarea id="note-' +
      esc(noteKey) +
      '" class="textarea-input unit-note-input" data-note-key="' +
      esc(noteKey) +
      '" placeholder="Write Markdown-lite revision notes, formulas, or exam reminders for Unit ' +
      u.unit +
      '...">' +
      esc(noteVal) +
      "</textarea>" +
      "</div>" +
      "</details>" +
      "</article>";
  });

  if (unitData.isLab && unitData.experiments) {
    const minReqMatch = (course.minExperiments || "").match(/(\d+)/);
    const minReq = minReqMatch ? Number(minReqMatch[1]) : unitData.experiments.length;
    const doneExps = unitData.experiments.filter(function (/** @type {Record<string, any>} */ ex) {
      return window.CS.isExperimentComplete(code, ex.no);
    }).length;
    const pctExp = Math.min(100, Math.round((doneExps / minReq) * 100));

    html +=
      '<div class="stack" id="lab-experiments">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
      "<h2>Lab Experiments, Viva Drill &amp; Observation Sheets</h2>" +
      '<span class="badge ' +
      (doneExps >= minReq ? "badge--ok" : "badge--accent") +
      ' mono">' +
      doneExps +
      " / " +
      minReq +
      " min required (" +
      unitData.experiments.length +
      " total)</span>" +
      "</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' +
      pctExp +
      '%"></div></div>' +
      '<div id="vivaDrillMount" class="no-print"></div>';

    unitData.experiments.forEach(function (/** @type {Record<string, any>} */ ex, /** @type {number} */ idx) {
      const exDone = window.CS.isExperimentComplete(code, ex.no);
      const exBmKey = "exp:" + code + "-E" + ex.no;
      const exBmed = window.CS.isBookmarked(exBmKey);
      html +=
        '<article class="card" id="exp-' +
        esc(ex.no) +
        '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
        '<div style="display:flex;gap:10px;align-items:baseline"><span class="badge badge--accent mono">Exp ' +
        esc(ex.no) +
        "</span><h3>" +
        fmt(ex.title) +
        "</h3></div>" +
        '<div class="row-wrap no-print">' +
        '<button type="button" class="btn btn--sm btn--secondary" data-bm="' +
        esc(exBmKey) +
        '">' +
        (exBmed ? "Starred" : "Star") +
        "</button>" +
        '<button type="button" class="btn btn--sm ' +
        (exDone ? "btn--primary" : "btn--secondary") +
        '" data-complete-exp="' +
        esc(ex.no) +
        '">' +
        (exDone ? "Done" : "Mark Done") +
        "</button>" +
        "</div>" +
        "</div>" +
        "<details open>" +
        '<summary style="cursor:pointer;font-weight:500">Procedure, Viva &amp; Observation Table</summary>' +
        '<div class="stack" style="margin-top:10px">' +
        "<p><strong>Procedure outline:</strong> " +
        fmt(ex.procedure) +
        "</p>" +
        '<div><strong>Viva Questions:</strong><ul class="concept-list" style="margin-top:4px">' +
        ex.viva
          .map(function (/** @type {string} */ v) {
            return "<li>" + fmt(v) + "</li>";
          })
          .join("") +
        "</ul></div>" +
        '<div class="callout"><strong style="font-size:0.875rem">Observation Columns:</strong> <span class="math-expr" style="font-size:0.9375rem">' +
        fmt(ex.observationTemplate) +
        "</span></div>" +
        window.CS_TOOLS.renderObservationSheetHtml(ex, idx) +
        "</div>" +
        "</details>" +
        "</article>";
    });
    html += "</div>";
  }
  html += "</div>";
  panelEl.innerHTML = html;

  wireWorkedSteppers(panelEl);
  window.CS_TOOLS.renderFlashcards(document.getElementById("fcMount"), code, unitData);
  window.CS_TOOLS.renderFormulaDrawer(document.getElementById("formulaMount"), code, unitData);
  window.CS_TOOLS.renderCCodePlayground(document.getElementById("cPlayMount"), code);
  window.CS_TOOLS.renderAutocadLookup(document.getElementById("acadMount"), code);
  window.CS_TOOLS.renderElectronicsCalc(document.getElementById("elecCalcMount"), code);
  window.CS_TOOLS.renderWpmTimer(document.getElementById("wpmMount"), code);
  window.CS_TOOLS.renderVivaDrill(document.getElementById("vivaDrillMount"), code, unitData);
  if (window.CS_SIMS) {
    const simMount = document.getElementById("simMount");
    window.CS_SIMS.renderNumericalStepper(simMount, code);
    window.CS_SIMS.renderCMemoryVisualizer(simMount, code);
    window.CS_SIMS.renderQuantumSimulator(simMount, code);
    window.CS_SIMS.renderElectronicsExplorer(simMount, code);
  }
  unitData.units.forEach(function (/** @type {Record<string, any>} */ u) {
    const aHost = document.getElementById("unitAudioMount-" + u.unit);
    if (aHost && window.CS_TOOLS.renderAudioBar) {
      window.CS_TOOLS.renderAudioBar(aHost, [u.title + ". " + u.summary].concat(u.quickGlance || []), {
        label: "Listen Unit"
      });
    }
  });
  panelEl.querySelectorAll("[data-share-unit]").forEach(function (b) {
    b.addEventListener("click", function () {
      const uNum = Number(b.getAttribute("data-share-unit"));
      const uObj = unitData.units.find(function (/** @type {Record<string, any>} */ x) {
        return Number(x.unit) === uNum;
      });
      if (uObj && window.CS_TOOLS.shareStudyCard) {
        window.CS_TOOLS.shareStudyCard({
          badge: code + " · Unit " + uObj.unit,
          title: uObj.title,
          lines: (uObj.quickGlance || []).slice(0, 6),
          url: location.href.split("#")[0] + "#unit-" + uObj.unit,
          filename: code + "-unit-" + uObj.unit
        });
      }
    });
  });
  if (unitData.isLab && unitData.experiments) {
    window.CS_TOOLS.wireObservationSheets(panelEl, code, unitData.experiments);
  }

  const rerender = function () {
    renderUnitsPanel(panelEl, code, course, unitData, allMats);
  };
  panelEl.querySelectorAll("button[data-complete-unit]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      window.CS.toggleUnitComplete(code, Number(btn.getAttribute("data-complete-unit")));
      rerender();
    });
  });
  panelEl.querySelectorAll("button[data-complete-exp]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      window.CS.toggleExperimentComplete(code, btn.getAttribute("data-complete-exp") || "");
      rerender();
    });
  });
  panelEl.querySelectorAll("button[data-bm]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      window.CS.toggleBookmark(btn.getAttribute("data-bm") || "");
      rerender();
    });
  });
  panelEl.querySelectorAll("button[data-toggle-mat-read]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      window.CS.toggleMaterialRead(btn.getAttribute("data-toggle-mat-read") || "");
      rerender();
    });
  });
  panelEl.querySelectorAll("button[data-unit-read]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const uNum = btn.getAttribute("data-unit-read");
      const matId = btn.getAttribute("data-mat-id");
      const item = allMats.find(function (x) {
        return x.id === matId;
      });
      const rHost = document.getElementById("unitMatReader-" + uNum);
      if (!item || !rHost) return;
      if (window.CS_READER && window.innerWidth <= 900) {
        window.CS_READER.open({
          url: "../" + item.previewFile,
          downloadUrl: "../" + item.file,
          fileName: item.fileName,
          title: item.title,
          matId: item.id
        });
        return;
      }
      const isImg = /\.(jpe?g|png|webp)$/i.test(item.previewFile);
      rHost.hidden = false;
      rHost.innerHTML =
        '<div class="callout">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
        "<strong>Reading: " +
        esc(item.title) +
        " (" +
        esc(item.format) +
        ")</strong>" +
        '<div class="row-wrap">' +
        '<button type="button" class="btn btn--sm btn--secondary open-mobile-unit-reader">Full-Screen Reader</button>' +
        '<a class="btn btn--sm btn--primary" href="../' +
        esc(item.file) +
        '" download="' +
        esc(item.fileName) +
        '">Download Original</a>' +
        '<button type="button" class="btn btn--sm btn--secondary close-unit-reader">Close Reader</button>' +
        "</div>" +
        "</div>" +
        (isImg
          ? '<img src="../' +
            esc(item.previewFile) +
            '" alt="' +
            esc(item.title) +
            '" style="max-width:100%;height:auto">'
          : '<iframe class="pyq-frame" style="height:560px" title="' +
            esc(item.title) +
            '" src="../' +
            esc(item.previewFile) +
            '"></iframe>') +
        "</div>";
      const mobBtn = rHost.querySelector(".open-mobile-unit-reader");
      if (mobBtn && window.CS_READER) {
        mobBtn.addEventListener("click", function () {
          window.CS_READER.open({
            url: "../" + item.previewFile,
            downloadUrl: "../" + item.file,
            fileName: item.fileName,
            title: item.title,
            matId: item.id
          });
        });
      }
      const closeReader = rHost.querySelector(".close-unit-reader");
      if (closeReader)
        closeReader.addEventListener("click", function () {
          rHost.hidden = true;
          rHost.innerHTML = "";
        });
      rHost.scrollIntoView({ behavior: "smooth" });
    });
  });

  panelEl.querySelectorAll(".unit-toc-link").forEach(function (lnk) {
    lnk.addEventListener("click", function () {
      lnk.scrollIntoView({ inline: "center", block: "nearest" });
    });
  });

  /** @type {ReturnType<typeof setTimeout>|null} */
  let noteTimer = null;
  panelEl.querySelectorAll(".unit-note-input").forEach(function (taEl) {
    const ta = /** @type {HTMLTextAreaElement} */ (taEl);
    function saveNote() {
      const pr = window.CS.getProgress();
      const nKey = ta.getAttribute("data-note-key") || "";
      if (nKey) pr.notes[nKey] = ta.value;
      window.CS.saveProgress(pr);
    }
    ta.addEventListener("input", function () {
      if (noteTimer) clearTimeout(noteTimer);
      noteTimer = setTimeout(saveNote, 450);
    });
    ta.addEventListener("blur", function () {
      saveNote();
      window.CS.toast("Unit notes saved");
    });
  });
}
