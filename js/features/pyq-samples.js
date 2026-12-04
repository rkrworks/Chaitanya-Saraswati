/** @type {Record<string, ReturnType<typeof setInterval>>} */
const mockTimers = {};

/**
 * Start or resume a 3-hour SEE mock paper countdown timer.
 * @param {string} paperId
 * @param {Element|null} btnEl
 * @returns {void}
 */
function startSampleTimer(paperId, btnEl) {
  const key = "cs_see_mock_" + paperId;
  let endTs = Number(sessionStorage.getItem(key) || "0");
  if (!endTs) {
    endTs = Date.now() + 180 * 60 * 1000;
    sessionStorage.setItem(key, String(endTs));
  }
  const badge = document.getElementById("mockTimer-" + paperId);
  const warn = document.getElementById("mockWarn-" + paperId);
  if (btnEl) btnEl.textContent = "Reset 3h Timer";
  if (mockTimers[paperId]) clearInterval(mockTimers[paperId]);
  function tick() {
    const rem = Math.max(0, Math.ceil((endTs - Date.now()) / 1000));
    if (badge) {
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      badge.textContent = h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }
    if (warn) warn.hidden = rem > 900;
    if (rem <= 0) {
      clearInterval(mockTimers[paperId]);
      sessionStorage.removeItem(key);
    }
  }
  tick();
  mockTimers[paperId] = setInterval(tick, 1000);
}

/**
 * Populate the printable sample SEE paper container and trigger print dialog.
 * @param {Record<string, any>} s
 * @returns {void}
 */
function printSamplePaper(s) {
  const esc = window.CS.escapeHtml;
  const fmt = window.CS.formatMath;
  let host = document.getElementById("samplePrintHost");
  const mainEl = document.getElementById("main");
  if (!host && mainEl) {
    host = document.createElement("section");
    host.id = "samplePrintHost";
    mainEl.appendChild(host);
  }
  if (!host) return;
  host.innerHTML =
    '<div style="padding:24px;font-family:serif;color:#000">' +
    '<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:16px">' +
    "<h2>CHAITANYA BHARATHI INSTITUTE OF TECHNOLOGY (AUTONOMOUS)</h2>" +
    "<p>B.E. / B.Tech Semester-I (R26 Model Sample Paper — Not Official PYQ)</p>" +
    "<h3>" +
    esc(s.course) +
    " — " +
    esc(s.title) +
    "</h3>" +
    "<p><strong>Time: 3 Hours</strong> &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Max Marks: " +
    esc(s.maxMarks) +
    "</strong></p>" +
    "</div>" +
    "<h4>PART - A (Short Answer Questions)</h4>" +
    "<ol>" +
    s.partA
      .map(function (/** @type {string} */ q) {
        return '<li style="margin-bottom:8px">' + fmt(q, s.course) + "</li>";
      })
      .join("") +
    "</ol>" +
    '<h4 style="margin-top:20px">PART - B (Long Answer / Numericals)</h4>' +
    "<ol>" +
    s.partB
      .map(function (/** @type {string} */ q) {
        return '<li style="margin-bottom:10px">' + fmt(q, s.course) + "</li>";
      })
      .join("") +
    "</ol>" +
    "</div>";
  document.body.classList.add("printing-sample-paper");
  window.print();
  setTimeout(function () {
    document.body.classList.remove("printing-sample-paper");
  }, 500);
}

/**
 * Render filtered Sample SEE papers with timers, status dropdowns, and print triggers.
 * @param {HTMLElement|null} sampleGrid
 * @param {Record<string, any>} pyq
 * @param {string} sVal
 * @param {string} stVal
 * @param {Record<string, any>} progress
 * @returns {void}
 */
export function renderSamplePapersSection(sampleGrid, pyq, sVal, stVal, progress) {
  if (!sampleGrid) return;
  const esc = window.CS.escapeHtml;
  const fmt = window.CS.formatMath;
  const sam = pyq.samplePapers.filter(function (/** @type {Record<string, any>} */ s) {
    const status = (progress.pyqStatus[s.id] && progress.pyqStatus[s.id].status) || "";
    const matchSubj = sVal === "all" || s.course === sVal;
    const matchStat =
      stVal === "all" || (stVal === "unsolved" && status !== "Solved") || (stVal === "solved" && status === "Solved");
    return matchSubj && matchStat;
  });

  sampleGrid.innerHTML = sam
    .map(function (/** @type {Record<string, any>} */ s) {
      const stObj = progress.pyqStatus[s.id];
      const st = stObj ? stObj.status : "Unattempted";
      return (
        '<article class="card" id="' +
        esc(s.id) +
        '">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center">' +
        '<div class="row-wrap"><span class="mono badge badge--warn">' +
        esc(s.course) +
        '</span><span class="badge badge--warn">' +
        esc(s.label) +
        "</span></div>" +
        '<div class="row-wrap">' +
        '<span id="mockTimer-' +
        esc(s.id) +
        '" class="badge badge--accent mono">3:00:00</span>' +
        '<button type="button" class="btn btn--sm btn--secondary" data-mock-start="' +
        esc(s.id) +
        '">Start 3h SEE Timer</button>' +
        '<button type="button" class="btn btn--sm btn--primary" data-print-sample="' +
        esc(s.id) +
        '">Print Exam Paper</button>' +
        "</div>" +
        "</div>" +
        '<div id="mockWarn-' +
        esc(s.id) +
        '" class="callout callout--warn" hidden><strong>15-Minute Warning:</strong> Under 15 minutes remaining on your 3-hour SEE mock timer.</div>' +
        "<h3>" +
        esc(s.title) +
        "</h3>" +
        '<div class="row-wrap">' +
        '<span class="muted" style="font-size:0.875rem">Duration: ' +
        esc(s.duration) +
        " · Max Marks: " +
        esc(s.maxMarks) +
        "</span>" +
        '<select class="select-input sample-status-sel" data-pyq-id="' +
        esc(s.id) +
        '" aria-label="Status for ' +
        esc(s.title) +
        '">' +
        '<option value=""' +
        (st === "Unattempted" ? " selected" : "") +
        ">Unattempted</option>" +
        '<option value="Attempted"' +
        (st === "Attempted" ? " selected" : "") +
        ">Attempted</option>" +
        '<option value="Solved"' +
        (st === "Solved" ? " selected" : "") +
        ">Solved</option>" +
        "</select>" +
        "</div>" +
        '<div><strong>Part A (Short Answer):</strong><ol class="concept-list" style="margin-top:6px">' +
        s.partA
          .map(function (/** @type {string} */ q) {
            return "<li>" + fmt(q, s.course) + "</li>";
          })
          .join("") +
        "</ol></div>" +
        '<div><strong>Part B (Long Answer / Numericals):</strong><ol class="concept-list" style="margin-top:6px">' +
        s.partB
          .map(function (/** @type {string} */ q) {
            return "<li>" + fmt(q, s.course) + "</li>";
          })
          .join("") +
        "</ol></div>" +
        "</article>"
      );
    })
    .join("");

  sampleGrid.querySelectorAll("[data-print-sample]").forEach(function (b) {
    b.addEventListener("click", function () {
      const found = pyq.samplePapers.find(function (/** @type {Record<string, any>} */ x) {
        return x.id === b.getAttribute("data-print-sample");
      });
      if (found) printSamplePaper(found);
    });
  });
  sampleGrid.querySelectorAll("[data-mock-start]").forEach(function (b) {
    const id = b.getAttribute("data-mock-start") || "";
    if (sessionStorage.getItem("cs_see_mock_" + id)) startSampleTimer(id, b);
    b.addEventListener("click", function () {
      sessionStorage.removeItem("cs_see_mock_" + id);
      startSampleTimer(id, b);
    });
  });
  sampleGrid.querySelectorAll(".sample-status-sel").forEach(function (selEl) {
    selEl.addEventListener("change", function () {
      const sInp = /** @type {HTMLSelectElement} */ (selEl);
      const pr = window.CS.getProgress();
      const id = sInp.getAttribute("data-pyq-id") || "";
      if (!sInp.value) delete pr.pyqStatus[id];
      else pr.pyqStatus[id] = { status: sInp.value, ts: new Date().toISOString() };
      window.CS.saveProgress(pr);
    });
  });
}
