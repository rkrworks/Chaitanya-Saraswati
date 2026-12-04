import { formatBytes } from "../logic/analytics.js";

/**
 * Render the searchable Study Materials Library, in-app reader, and offline course caching.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderMaterialsPage(data) {
  const esc = window.CS.escapeHtml;
  const matData = data.materials;
  const listHost = document.getElementById("matListHost");
  const readerHost = document.getElementById("matReaderHost");
  const sumHost = document.getElementById("matSummaryHost");
  const subjSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("matSubjectFilter"));
  const unitSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("matUnitFilter"));
  const catSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("matCatFilter"));
  const fmtSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("matFmtFilter"));
  const readSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("matReadFilter"));
  const covHost = document.getElementById("matCoverageHost");
  const searchInp = /** @type {HTMLInputElement|null} */ (document.getElementById("matSearchInput"));
  const countLbl = document.getElementById("matCountLabel");
  if (!matData || !listHost || !subjSel || !unitSel || !catSel || !fmtSel || !searchInp || !countLbl) return;

  const listEl = listHost;
  const sSelEl = subjSel;
  const uSelEl = unitSel;
  const cSelEl = catSel;
  const fSelEl = fmtSel;
  const qInpEl = searchInp;
  const cntEl = countLbl;

  const all = matData.materials || [];
  const pdfCount = all.filter(function (/** @type {Record<string, any>} */ m) {
    return m.format === "PDF";
  }).length;
  const pptCount = all.filter(function (/** @type {Record<string, any>} */ m) {
    return m.format === "PPTX" || m.format === "PPT";
  }).length;
  const labCount = all.filter(function (/** @type {Record<string, any>} */ m) {
    return m.unit === "Lab" || m.category === "Lab Material";
  }).length;

  function drawSummaryAndCoverage() {
    const readCount = all.filter(function (/** @type {Record<string, any>} */ m) {
      return window.CS.isMaterialRead(m.id);
    }).length;
    if (sumHost) {
      sumHost.innerHTML =
        '<div class="card"><div class="stat-val">' +
        all.length +
        '</div><div class="stat-label">Total Study Files (' +
        readCount +
        " read)</div></div>" +
        '<div class="card"><div class="stat-val">' +
        pdfCount +
        '</div><div class="stat-label">PDF Documents</div></div>' +
        '<div class="card"><div class="stat-val">' +
        pptCount +
        '</div><div class="stat-label">PPT / PPTX Decks</div></div>' +
        '<div class="card"><div class="stat-val">' +
        labCount +
        '</div><div class="stat-label">Lab Manuals &amp; Records</div></div>';
    }
    if (covHost) {
      /** @type {Record<string, { total: number, read: number }>} */
      const byCourse = {};
      all.forEach(function (/** @type {Record<string, any>} */ m) {
        if (!byCourse[m.course]) byCourse[m.course] = { total: 0, read: 0 };
        byCourse[m.course].total++;
        if (window.CS.isMaterialRead(m.id)) byCourse[m.course].read++;
      });
      covHost.innerHTML =
        '<details class="card"><summary style="cursor:pointer;font-weight:600">Unit &amp; Subject Study Material Coverage (' +
        readCount +
        "/" +
        all.length +
        " Read)</summary>" +
        '<div class="grid-4" style="margin-top:12px">' +
        Object.keys(byCourse)
          .sort()
          .map(function (c) {
            const st = byCourse[c];
            const pct = st.total ? Math.round((st.read / st.total) * 100) : 0;
            return (
              '<div class="glance-box"><div style="display:flex;justify-content:space-between;font-size:0.875rem;margin-bottom:4px"><strong class="mono">' +
              esc(c) +
              '</strong><span class="mono">' +
              st.read +
              "/" +
              st.total +
              '</span></div><div class="progress-track"><div class="progress-fill" style="width:' +
              pct +
              '%"></div></div></div>'
            );
          })
          .join("") +
        "</div>" +
        "</details>";
    }
  }
  drawSummaryAndCoverage();

  const courses = Array.from(
    new Set(
      all.map(function (/** @type {Record<string, any>} */ m) {
        return m.course;
      })
    )
  ).sort();
  const units = Array.from(
    new Set(
      all.map(function (/** @type {Record<string, any>} */ m) {
        return m.unit;
      })
    )
  );
  const cats = Array.from(
    new Set(
      all.map(function (/** @type {Record<string, any>} */ m) {
        return m.category;
      })
    )
  ).sort();
  const fmts = Array.from(
    new Set(
      all.map(function (/** @type {Record<string, any>} */ m) {
        return m.format;
      })
    )
  ).sort();

  sSelEl.innerHTML =
    '<option value="all">All Subjects</option>' +
    courses
      .map(function (c) {
        const cObj =
          data.courses &&
          data.courses.courses.find(function (/** @type {Record<string, any>} */ x) {
            return x.code === c;
          });
        return (
          '<option value="' +
          esc(c) +
          '">' +
          esc(c) +
          (cObj ? " — " + esc(cObj.title) : " — General / Schedules") +
          "</option>"
        );
      })
      .join("");
  uSelEl.innerHTML =
    '<option value="all">All Units &amp; Labs</option>' +
    units
      .map(function (u) {
        return '<option value="' + esc(u) + '">' + esc(u) + "</option>";
      })
      .join("");
  cSelEl.innerHTML =
    '<option value="all">All Categories</option>' +
    cats
      .map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(c) + "</option>";
      })
      .join("");
  fSelEl.innerHTML =
    '<option value="all">All Formats</option>' +
    fmts
      .map(function (f) {
        return '<option value="' + esc(f) + '">' + esc(f) + "</option>";
      })
      .join("");

  const params = new URLSearchParams(location.search);
  const courseParam = params.get("course");
  if (courseParam) sSelEl.value = courseParam;

  /** @param {Record<string, any>} item */
  function openReader(item) {
    if (!readerHost || !item) return;
    const rEl = readerHost;
    if (window.CS_READER && window.innerWidth <= 900 && item.previewFile) {
      window.CS_READER.open({
        url: "../" + item.previewFile,
        downloadUrl: "../" + item.file,
        fileName: item.fileName,
        title: item.title,
        matId: item.id
      });
      return;
    }
    rEl.hidden = false;
    const isImg = item.previewFile && /\.(jpe?g|png|webp)$/i.test(item.previewFile);
    const viewer = !item.previewFile
      ? '<div class="callout callout--warn">Direct inline preview is not supported for <code>.' +
        esc(item.format.toLowerCase()) +
        "</code> CAD/spreadsheet files. Download the file directly below to open it locally.</div>"
      : isImg
        ? '<img src="../' +
          esc(item.previewFile) +
          '" alt="' +
          esc(item.title) +
          '" style="max-width:100%;height:auto;border:1px solid var(--line);border-radius:var(--r-md)">'
        : '<iframe class="pyq-frame" style="height:640px" title="' +
          esc(item.title) +
          '" src="../' +
          esc(item.previewFile) +
          '"></iframe>';

    rEl.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
      "<div>" +
      '<div class="row-wrap"><span class="mono badge badge--accent">' +
      esc(item.course) +
      '</span><span class="badge badge--neutral">' +
      esc(item.unit) +
      '</span><span class="badge badge--ok">' +
      esc(item.format) +
      " · " +
      formatBytes(item.sizeBytes) +
      "</span></div>" +
      '<h2 style="margin-top:6px;font-size:1.3rem">' +
      esc(item.title) +
      "</h2>" +
      '<p class="muted" style="font-size:0.875rem">Topic: ' +
      esc(item.topic) +
      "</p>" +
      "</div>" +
      '<div class="row-wrap">' +
      (item.previewFile
        ? '<button type="button" id="openMobileCanvasReaderBtn" class="btn btn--sm btn--secondary">Night / Mobile Reader</button>'
        : "") +
      '<a class="btn btn--sm btn--primary" href="../' +
      esc(item.file) +
      '" download="' +
      esc(item.fileName) +
      '">Download Original (' +
      esc(item.format) +
      ")</a>" +
      (item.previewFile
        ? '<a class="btn btn--sm btn--secondary" href="../' +
          esc(item.previewFile) +
          '" target="_blank" rel="noopener">Open Full Tab</a>'
        : "") +
      '<button type="button" id="closeMatReaderBtn" class="btn btn--sm btn--secondary">Close Reader</button>' +
      "</div>" +
      "</div>" +
      viewer +
      "</div>";
    const canvasBtn = document.getElementById("openMobileCanvasReaderBtn");
    if (canvasBtn && window.CS_READER && item.previewFile) {
      canvasBtn.addEventListener("click", function () {
        window.CS_READER.open({
          url: "../" + item.previewFile,
          downloadUrl: "../" + item.file,
          fileName: item.fileName,
          title: item.title,
          matId: item.id
        });
      });
    }
    if (!item.previewFile && window.CSPlatform && window.CSPlatform.isNative()) {
      window.CSPlatform.openDocument({
        url: "../" + item.file,
        downloadUrl: "../" + item.file,
        fileName: item.fileName,
        title: item.title,
        matId: item.id
      });
    }
    const closeBtn = document.getElementById("closeMatReaderBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        rEl.hidden = true;
        rEl.innerHTML = "";
      });
    }
    rEl.scrollIntoView({ behavior: "smooth" });
  }

  function drawList() {
    const s = sSelEl.value;
    const u = uSelEl.value;
    const c = cSelEl.value;
    const f = fSelEl.value;
    const r = readSel ? readSel.value : "all";
    const q = (qInpEl.value || "").trim().toLowerCase();

    const filtered = all.filter(function (/** @type {Record<string, any>} */ m) {
      if (s !== "all" && m.course !== s) return false;
      if (u !== "all" && m.unit !== u) return false;
      if (c !== "all" && m.category !== c) return false;
      if (f !== "all" && m.format !== f) return false;
      const isRead = window.CS.isMaterialRead(m.id);
      if (r === "read" && !isRead) return false;
      if (r === "unread" && isRead) return false;
      if (
        q &&
        (m.title + " " + m.topic + " " + m.unit + " " + m.course + " " + m.fileName).toLowerCase().indexOf(q) === -1
      )
        return false;
      return true;
    });

    cntEl.textContent = filtered.length + " of " + all.length + " files shown";
    if (!filtered.length) {
      listEl.innerHTML =
        '<div class="callout callout--warn"><strong>No study materials match these filters.</strong></div>';
      return;
    }

    /** @type {Record<string, Array<Record<string, any>>>} */
    const byUnit = {};
    filtered.forEach(function (/** @type {Record<string, any>} */ m) {
      const grpKey = m.course + " · " + m.unit;
      if (!byUnit[grpKey]) byUnit[grpKey] = [];
      byUnit[grpKey].push(m);
    });

    listEl.innerHTML = Object.keys(byUnit)
      .map(function (grp) {
        const items = byUnit[grp].slice().sort(function (a, b) {
          const ga = a.category === "Study Guide" ? 0 : 1;
          const gb = b.category === "Study Guide" ? 0 : 1;
          return ga - gb;
        });
        return (
          '<section class="stack">' +
          '<h2 style="font-size:1.25rem">' +
          esc(grp) +
          " (" +
          items.length +
          ")</h2>" +
          '<div class="grid-3">' +
          items
            .map(function (m) {
              const isRead = window.CS.isMaterialRead(m.id);
              const viewLabel = m.format === "PDF" ? "View PDF" : "Read Online";
              return (
                '<article class="card">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                '<div class="row-wrap"><span class="mono badge badge--accent">' +
                esc(m.course) +
                '</span><span class="badge badge--neutral">' +
                esc(m.unit) +
                "</span></div>" +
                '<span class="badge badge--neutral">' +
                esc(m.category) +
                " · " +
                esc(m.format) +
                "</span>" +
                "</div>" +
                '<h3 style="font-size:1.05rem">' +
                esc(m.title) +
                "</h3>" +
                '<p class="muted" style="font-size:0.875rem"><strong>Topic:</strong> ' +
                esc(m.topic) +
                "<br><strong>Size:</strong> " +
                formatBytes(m.sizeBytes) +
                "</p>" +
                '<div class="row-wrap" style="margin-top:auto">' +
                (m.previewFile
                  ? '<button type="button" class="btn btn--sm btn--primary" data-read-mat="' +
                    esc(m.id) +
                    '">' +
                    viewLabel +
                    "</button>"
                  : "") +
                '<a class="btn btn--sm btn--secondary" href="../' +
                esc(m.file) +
                '" download="' +
                esc(m.fileName) +
                '">Download</a>' +
                '<button type="button" class="btn btn--sm ' +
                (isRead ? "btn--primary" : "btn--secondary") +
                '" data-mat-read-toggle="' +
                esc(m.id) +
                '" aria-pressed="' +
                (isRead ? "true" : "false") +
                '">' +
                (isRead ? "Read" : "Mark Read") +
                "</button>" +
                "</div>" +
                "</article>"
              );
            })
            .join("") +
          "</div>" +
          "</section>"
        );
      })
      .join("");

    listEl.querySelectorAll("[data-read-mat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-read-mat");
        const item = all.find(function (/** @type {Record<string, any>} */ x) {
          return x.id === id;
        });
        if (item) openReader(item);
      });
    });
    listEl.querySelectorAll("[data-mat-read-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.CS.toggleMaterialRead(btn.getAttribute("data-mat-read-toggle") || "");
        drawSummaryAndCoverage();
        drawList();
      });
    });
  }

  [sSelEl, uSelEl, cSelEl, fSelEl, readSel].forEach(function (el) {
    if (el) el.addEventListener("change", drawList);
  });
  /** @type {ReturnType<typeof setTimeout>|null} */
  let timer = null;
  qInpEl.addEventListener("input", function () {
    if (timer) clearTimeout(timer);
    timer = setTimeout(drawList, 120);
  });
  const resetMatBtn = document.getElementById("matResetBtn");
  if (resetMatBtn) {
    resetMatBtn.addEventListener("click", function () {
      sSelEl.value = "all";
      uSelEl.value = "all";
      cSelEl.value = "all";
      fSelEl.value = "all";
      if (readSel) readSel.value = "all";
      qInpEl.value = "";
      drawList();
    });
  }

  drawList();
  window.addEventListener("cs:material-read-changed", function () {
    drawSummaryAndCoverage();
    drawList();
  });
  if (resetMatBtn && resetMatBtn.parentNode && !document.getElementById("matSaveOfflineBtn")) {
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.id = "matSaveOfflineBtn";
    saveBtn.className = "btn btn--sm btn--primary";
    saveBtn.textContent = "Save Selected Course Offline";
    saveBtn.hidden = sSelEl.value === "all" || sSelEl.value === "GENERAL";
    resetMatBtn.parentNode.insertBefore(saveBtn, resetMatBtn);
    sSelEl.addEventListener("change", function () {
      saveBtn.hidden = sSelEl.value === "all" || sSelEl.value === "GENERAL";
    });
    saveBtn.addEventListener("click", function () {
      const cCode = sSelEl.value;
      if (!window.CS_OFFLINE || cCode === "all" || cCode === "GENERAL") return;
      saveBtn.disabled = true;
      window.CS_OFFLINE.saveCoursePack(cCode, function (/** @type {{ done: number, total: number }} */ prog) {
        saveBtn.textContent = "Caching " + prog.done + "/" + prog.total + "...";
      })
        .then(function (/** @type {{ files: number }} */ res) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Saved Offline (" + res.files + " files)";
          window.CS.toast("Saved " + cCode + " for offline reading");
        })
        .catch(function () {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Selected Course Offline";
          window.CS.toast("Offline Cache Storage unavailable over file://");
        });
    });
  }
  const targetId = params.get("id");
  if (targetId) {
    const found = all.find(function (/** @type {Record<string, any>} */ x) {
      return x.id === targetId;
    });
    if (found) openReader(found);
  }
}
