import { renderMaterialCardHtml } from "./subject-overview.js";

const CANON_UNITS = [
  "Unit I",
  "Unit I & II",
  "Units I–II",
  "Unit II",
  "Unit III",
  "Unit IV",
  "Unit V",
  "Module 1 (Curves & Points)",
  "Module 1 (Projections)",
  "Module 2 (Solids & Sections)",
  "Module 2 (Isometric)",
  "All Units",
  "Lab"
];

/** @type {Record<string, string>} */
const PAIR_MAP = {
  "26PYC01": "26PYC02",
  "26PYC02": "26PYC01",
  "26CSC01": "26CSC02",
  "26CSC02": "26CSC01",
  "26EGC01": "26EGC02",
  "26EGC02": "26EGC01",
  "26ECC40": "26ECC41",
  "26ECC41": "26ECC40"
};

/**
 * Render the Course Resources tab (offline course pack, materials archive, textbooks, links).
 * @param {HTMLElement|null} resPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Array<Record<string, any>>} allMats
 * @param {() => void} onUnitsSync
 * @returns {void}
 */
export function renderResourcesPanel(resPanel, code, course, allMats, onUnitsSync) {
  if (!resPanel) return;
  const panelEl = resPanel;
  const esc = window.CS.escapeHtml;
  const tb = course.textbooks.length
    ? '<ol class="concept-list">' +
      course.textbooks
        .map(function (/** @type {string} */ t) {
          return "<li>" + esc(t) + "</li>";
        })
        .join("") +
      "</ol>"
    : '<p class="muted">No separate textbooks listed in R26 syllabus PDF for this course.</p>';
  const sr = course.suggestedReading.length
    ? '<ol class="concept-list">' +
      course.suggestedReading
        .map(function (/** @type {string} */ s) {
          return "<li>" + esc(s) + "</li>";
        })
        .join("") +
      "</ol>"
    : '<p class="muted">No suggested readings listed in R26 syllabus PDF.</p>';
  const ol = course.onlineResources.length
    ? '<ul class="concept-list">' +
      course.onlineResources
        .map(function (/** @type {{ url?: string, label: string }} */ r) {
          return r.url
            ? '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a></li>"
            : "<li>" + esc(r.label) + "</li>";
        })
        .join("") +
      "</ul>"
    : '<p class="muted">No online resource URLs listed in R26 syllabus PDF.</p>';

  const courseMats = allMats.filter(function (m) {
    return m.course === code || (PAIR_MAP[code] && m.course === PAIR_MAP[code]);
  });
  /** @type {Record<string, Array<Record<string, any>>>} */
  const matByUnit = {};
  courseMats.forEach(function (m) {
    const uKey =
      code === "26ECC40" && (m.fileName === "labview.pptx" || m.fileName === "labview_myrio_my_DAQ.pptx")
        ? "Unit V"
        : m.unit;
    if (!matByUnit[uKey]) matByUnit[uKey] = [];
    matByUnit[uKey].push(m);
  });
  const orderedUnits = Object.keys(matByUnit).sort(function (a, b) {
    const ia = CANON_UNITS.indexOf(a);
    const ib = CANON_UNITS.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  const savedOffline = window.CS_OFFLINE ? window.CS_OFFLINE.isCourseSaved(code) : null;
  const offlinePackCard =
    '<div class="card">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
    "<div>" +
    "<h3>Offline Course Pack (" +
    esc(code) +
    ")</h3>" +
    '<p class="muted" style="font-size:0.875rem">Cache JSON syllabus, MCQs, and all ' +
    courseMats.length +
    " unit PDFs/slides for offline study on phone or bus.</p>" +
    "</div>" +
    '<div class="row-wrap">' +
    (savedOffline
      ? '<span class="badge badge--ok">Available Offline (' + esc(savedOffline.files) + " files)</span>"
      : "") +
    '<button type="button" id="saveCourseOfflineBtn" class="btn btn--sm btn--primary">' +
    (savedOffline ? "Update Offline Pack" : "Save Offline") +
    "</button>" +
    "</div>" +
    "</div>" +
    '<div id="offlinePackStatus" hidden style="margin-top:8px">' +
    '<div class="progress-track"><div id="offlinePackBar" class="progress-fill" style="width:0%"></div></div>' +
    '<p id="offlinePackText" class="muted mono" style="font-size:0.8125rem;margin-top:6px"></p>' +
    "</div>" +
    "</div>";

  const matHtml = courseMats.length
    ? '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      "<h3>Course Study Materials, PDFs, PPTs &amp; Lab Files (" +
      courseMats.length +
      ")</h3>" +
      '<a class="btn btn--sm btn--secondary" href="materials.html?course=' +
      esc(code) +
      '">Open Full Archive</a>' +
      "</div>" +
      '<div id="subjMatReader" hidden style="margin-top:8px"></div>' +
      orderedUnits
        .map(function (uName) {
          return (
            '<div class="stack" style="margin-top:12px">' +
            '<h4 style="color:var(--action)">' +
            esc(uName) +
            " (" +
            matByUnit[uName].length +
            ")</h4>" +
            '<div class="grid-2">' +
            matByUnit[uName]
              .map(function (m) {
                return renderMaterialCardHtml(m, "data-subj-read");
              })
              .join("") +
            "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    : "";

  panelEl.innerHTML =
    '<div class="stack-lg">' +
    offlinePackCard +
    matHtml +
    '<div class="card"><h3>Text Books (R26 Syllabus)</h3>' +
    tb +
    "</div>" +
    '<div class="card"><h3>Suggested Reading</h3>' +
    sr +
    "</div>" +
    '<div class="card"><h3>Online Resources &amp; Virtual Labs</h3>' +
    ol +
    "</div>" +
    "</div>";

  const offlineBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("saveCourseOfflineBtn"));
  if (offlineBtn && window.CS_OFFLINE) {
    offlineBtn.addEventListener("click", function () {
      const stBox = document.getElementById("offlinePackStatus");
      const stBar = document.getElementById("offlinePackBar");
      const stTxt = document.getElementById("offlinePackText");
      offlineBtn.disabled = true;
      if (stBox) stBox.hidden = false;
      window.CS_OFFLINE.saveCoursePack(
        code,
        function (/** @type {{ total: number, done: number, bytes: number }} */ prog) {
          const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
          const mb = (prog.bytes / 1048576).toFixed(1);
          if (stBar) stBar.style.width = pct + "%";
          if (stTxt) stTxt.textContent = "Caching " + prog.done + " / " + prog.total + " files · " + mb + " MB";
        }
      )
        .then(function (/** @type {{ files: number }} */ res) {
          window.CS.toast(code + " saved for offline reading (" + res.files + " files)");
          renderResourcesPanel(panelEl, code, course, allMats, onUnitsSync);
        })
        .catch(function () {
          offlineBtn.disabled = false;
          if (stTxt) stTxt.textContent = "Offline Cache Storage requires HTTPS or localhost.";
          window.CS.toast("Offline pack unavailable over file://");
        });
    });
  }

  panelEl.querySelectorAll("[data-toggle-mat-read]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      window.CS.toggleMaterialRead(btn.getAttribute("data-toggle-mat-read") || "");
      renderResourcesPanel(panelEl, code, course, allMats, onUnitsSync);
      onUnitsSync();
    });
  });

  panelEl.querySelectorAll("[data-subj-read]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const item = courseMats.find(function (x) {
        return x.id === btn.getAttribute("data-subj-read");
      });
      const rHost = document.getElementById("subjMatReader");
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
        '<button type="button" id="openMobSubjReader" class="btn btn--sm btn--secondary">Full-Screen Reader</button>' +
        '<a class="btn btn--sm btn--primary" href="../' +
        esc(item.file) +
        '" download="' +
        esc(item.fileName) +
        '">Download Original</a>' +
        '<button type="button" id="closeSubjReader" class="btn btn--sm btn--secondary">Close Reader</button>' +
        "</div>" +
        "</div>" +
        (isImg
          ? '<img src="../' +
            esc(item.previewFile) +
            '" alt="' +
            esc(item.title) +
            '" style="max-width:100%;height:auto">'
          : '<iframe class="pyq-frame" style="height:600px" title="' +
            esc(item.title) +
            '" src="../' +
            esc(item.previewFile) +
            '"></iframe>') +
        "</div>";
      const mobBtn = document.getElementById("openMobSubjReader");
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
      const closeBtn = document.getElementById("closeSubjReader");
      if (closeBtn)
        closeBtn.addEventListener("click", function () {
          rHost.hidden = true;
          rHost.innerHTML = "";
        });
      rHost.scrollIntoView({ behavior: "smooth" });
    });
  });
}
