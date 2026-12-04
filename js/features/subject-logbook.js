import { readLogbookStore, saveLogbookStore } from "../storage/logbook-store.js";

/**
 * Render the Practical Lab Logbook panel with A4 Print and CSV export.
 * @param {HTMLElement|null} logbookPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Record<string, any>} unitData
 * @returns {void}
 */
export function renderLabLogbook(logbookPanel, code, course, unitData) {
  if (!logbookPanel || !unitData.isLab || !Array.isArray(unitData.experiments)) return;
  const panelEl = logbookPanel;
  const esc = window.CS.escapeHtml;
  const fmt = function (/** @type {string} */ s) {
    return window.CS.formatMath(s, code);
  };
  const store = readLogbookStore();
  const courseMap = store.courses[code] || {};
  const exps = unitData.experiments;
  const filledCount = exps.filter(function (/** @type {Record<string, any>} */ ex) {
    const rec = courseMap[String(ex.no)];
    return rec && (String(rec.observations || "").trim() || String(rec.result || "").trim());
  }).length;

  let defaultName = store.studentName;
  let defaultRoll = store.studentRoll;
  if (!defaultName && !defaultRoll) {
    try {
      const sessRaw = localStorage.getItem("cs_auth_session_v1");
      if (sessRaw) {
        const sess = JSON.parse(sessRaw);
        if (sess && sess.name) defaultName = String(sess.name);
        if (sess && sess.rollNo) defaultRoll = String(sess.rollNo);
      }
    } catch (err) {
      if (window.CS && window.CS.reportError) window.CS.reportError("logbook:read-auth", err);
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  panelEl.innerHTML =
    '<div class="stack-lg">' +
    '<div class="card">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
    '<div class="stack" style="gap:4px">' +
    '<div class="row-wrap"><span class="badge badge--accent mono">' +
    esc(code) +
    ' Logbook</span><span class="mono muted" style="font-size:0.875rem">' +
    filledCount +
    " / " +
    exps.length +
    " experiments recorded</span></div>" +
    "<h3>Practical Lab Logbook &amp; Record Export</h3>" +
    '<p class="muted" style="font-size:0.9375rem">Record lab dates, observations, results, and conclusions offline. Export an A4 print-ready record sheet or CSV archive anytime.</p>' +
    "</div>" +
    '<div class="row-wrap no-print">' +
    '<button type="button" id="printLogbookBtn" class="btn btn--sm btn--primary">Export A4 Record (Print / PDF)</button>' +
    '<button type="button" id="exportLogbookCsvBtn" class="btn btn--sm btn--secondary">Export Observations (CSV)</button>' +
    "</div>" +
    "</div>" +
    '<div class="grid-2 no-print" style="margin-top:12px">' +
    '<div class="stack" style="gap:4px"><label for="lbStudentName" class="muted" style="font-size:0.875rem">Student Name (Print Header)</label><input id="lbStudentName" type="text" class="select-input" style="width:100%" value="' +
    esc(defaultName) +
    '" placeholder="e.g., Ananya Rao"></div>' +
    '<div class="stack" style="gap:4px"><label for="lbStudentRoll" class="muted" style="font-size:0.875rem">Roll Number (Print Header)</label><input id="lbStudentRoll" type="text" class="select-input" style="width:100%" value="' +
    esc(defaultRoll) +
    '" placeholder="e.g., 160126737001"></div>' +
    "</div>" +
    "</div>" +
    exps
      .map(function (/** @type {Record<string, any>} */ ex) {
        const rec = courseMap[String(ex.no)] || {};
        const dt = rec.date || "";
        const obs = rec.observations || "";
        const res = rec.result || "";
        const conc = rec.conclusion || "";
        const hasData = !!(dt || obs.trim() || res.trim() || conc.trim());
        return (
          '<article class="card" id="exp-log-' +
          esc(ex.no) +
          '" data-lb-exp="' +
          esc(ex.no) +
          '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<div style="display:flex;gap:10px;align-items:baseline"><span class="badge badge--accent mono">Exp ' +
          esc(ex.no) +
          "</span><h4>" +
          fmt(ex.title) +
          "</h4></div>" +
          '<span class="badge ' +
          (hasData ? "badge--ok" : "badge--neutral") +
          '" data-lb-status="' +
          esc(ex.no) +
          '">' +
          (hasData ? "Saved" : "Not Recorded") +
          "</span>" +
          "</div>" +
          '<div class="grid-2" style="margin-top:10px">' +
          '<div class="stack" style="gap:4px"><label for="lbDate-' +
          esc(ex.no) +
          '" class="muted" style="font-size:0.875rem">Date Performed</label><input id="lbDate-' +
          esc(ex.no) +
          '" type="date" class="select-input" style="width:100%" value="' +
          esc(dt || todayIso) +
          '"></div>' +
          '<div class="stack" style="gap:4px"><label for="lbResult-' +
          esc(ex.no) +
          '" class="muted" style="font-size:0.875rem">Result / Measured Value</label><input id="lbResult-' +
          esc(ex.no) +
          '" type="text" class="select-input" style="width:100%" value="' +
          esc(res) +
          '" placeholder="Summary result verified"></div>' +
          "</div>" +
          '<div class="stack" style="gap:4px;margin-top:10px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<label for="lbObs-' +
          esc(ex.no) +
          '" class="muted" style="font-size:0.875rem">Observations &amp; Readings</label>' +
          '<button type="button" class="btn btn--sm btn--secondary no-print" data-lb-prefill="' +
          esc(ex.no) +
          '">Insert Columns Template</button>' +
          "</div>" +
          '<textarea id="lbObs-' +
          esc(ex.no) +
          '" class="textarea-input" style="min-height:92px" placeholder="' +
          esc(ex.observationTemplate || "Readings, trial values, circuit/sample measurements...") +
          '">' +
          esc(obs) +
          "</textarea>" +
          "</div>" +
          '<div class="stack" style="gap:4px;margin-top:10px">' +
          '<label for="lbConc-' +
          esc(ex.no) +
          '" class="muted" style="font-size:0.875rem">Conclusion / Inference</label>' +
          '<textarea id="lbConc-' +
          esc(ex.no) +
          '" class="textarea-input" style="min-height:72px" placeholder="Error analysis, key takeaway, or viva note...">' +
          esc(conc) +
          "</textarea>" +
          "</div>" +
          '<div class="row-wrap no-print" style="margin-top:10px">' +
          '<button type="button" class="btn btn--sm btn--primary" data-lb-save="' +
          esc(ex.no) +
          '">Save Entry</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("") +
    "</div>";

  function saveHeaderMeta() {
    const st = readLogbookStore();
    const nmEl = /** @type {HTMLInputElement|null} */ (document.getElementById("lbStudentName"));
    const rlEl = /** @type {HTMLInputElement|null} */ (document.getElementById("lbStudentRoll"));
    st.studentName = nmEl ? nmEl.value.trim() : "";
    st.studentRoll = rlEl ? rlEl.value.trim() : "";
    saveLogbookStore(st);
  }

  /**
   * @param {string} expNo
   * @param {boolean} notify
   */
  function saveExpEntry(expNo, notify) {
    saveHeaderMeta();
    const st = readLogbookStore();
    if (!st.courses[code]) st.courses[code] = {};
    const dEl = /** @type {HTMLInputElement|null} */ (document.getElementById("lbDate-" + expNo));
    const rEl = /** @type {HTMLInputElement|null} */ (document.getElementById("lbResult-" + expNo));
    const oEl = /** @type {HTMLTextAreaElement|null} */ (document.getElementById("lbObs-" + expNo));
    const cEl = /** @type {HTMLTextAreaElement|null} */ (document.getElementById("lbConc-" + expNo));
    st.courses[code][String(expNo)] = {
      date: dEl ? dEl.value : todayIso,
      observations: oEl ? oEl.value : "",
      result: rEl ? rEl.value : "",
      conclusion: cEl ? cEl.value : "",
      updatedAt: new Date().toISOString()
    };
    if (saveLogbookStore(st)) {
      const badge = panelEl.querySelector('[data-lb-status="' + expNo + '"]');
      if (badge) {
        badge.className = "badge badge--ok";
        badge.textContent = "Saved";
      }
      if (notify) window.CS.toast("Saved Exp " + expNo + " logbook entry");
    }
  }

  const nmInp = document.getElementById("lbStudentName");
  const rlInp = document.getElementById("lbStudentRoll");
  if (nmInp) nmInp.addEventListener("change", saveHeaderMeta);
  if (rlInp) rlInp.addEventListener("change", saveHeaderMeta);

  panelEl.querySelectorAll("[data-lb-prefill]").forEach(function (b) {
    b.addEventListener("click", function () {
      const no = b.getAttribute("data-lb-prefill") || "";
      const ex = exps.find(function (/** @type {Record<string, any>} */ x) {
        return String(x.no) === no;
      });
      const oEl = /** @type {HTMLTextAreaElement|null} */ (document.getElementById("lbObs-" + no));
      if (oEl && ex && ex.observationTemplate) {
        oEl.value = (oEl.value ? oEl.value + "\n" : "") + ex.observationTemplate + "\nTrial 1: \nTrial 2: ";
        saveExpEntry(no, false);
      }
    });
  });

  panelEl.querySelectorAll("[data-lb-save]").forEach(function (b) {
    b.addEventListener("click", function () {
      saveExpEntry(b.getAttribute("data-lb-save") || "", true);
    });
  });

  const printBtn = document.getElementById("printLogbookBtn");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      exps.forEach(function (/** @type {Record<string, any>} */ ex) {
        saveExpEntry(String(ex.no), false);
      });
      const st = readLogbookStore();
      const map = st.courses[code] || {};
      const mainEl = document.getElementById("main");
      if (!mainEl) return;
      let host = document.getElementById("logbookPrintHost");
      if (!host) {
        host = document.createElement("div");
        host.id = "logbookPrintHost";
        mainEl.appendChild(host);
      }
      const rowsHtml = exps
        .map(function (/** @type {Record<string, any>} */ ex) {
          const rec = map[String(ex.no)] || {};
          return (
            '<div class="card" style="margin-bottom:14px;padding:14px">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px">' +
            "<strong>Exp " +
            esc(ex.no) +
            ": " +
            esc(ex.title) +
            "</strong>" +
            '<span class="mono">Date: ' +
            esc(rec.date || "________") +
            "</span>" +
            "</div>" +
            "<p><strong>Observations:</strong> " +
            esc(rec.observations || "—") +
            "</p>" +
            '<p style="margin-top:4px"><strong>Result:</strong> ' +
            esc(rec.result || "—") +
            "</p>" +
            '<p style="margin-top:4px"><strong>Conclusion:</strong> ' +
            esc(rec.conclusion || "—") +
            "</p>" +
            "</div>"
          );
        })
        .join("");
      host.innerHTML =
        '<div class="wrap stack" style="padding:20px">' +
        "<h1>Chaitanya Bharathi Institute of Technology · R26 Practical Record</h1>" +
        '<p class="mono">' +
        esc(code) +
        " — " +
        esc(course.title) +
        "</p>" +
        "<p><strong>Student Name:</strong> " +
        esc(st.studentName || "____________________") +
        " &nbsp;&nbsp; <strong>Roll No:</strong> " +
        esc(st.studentRoll || "______________") +
        " &nbsp;&nbsp; <strong>Printed:</strong> " +
        esc(todayIso) +
        "</p>" +
        rowsHtml +
        '<p style="margin-top:24px;display:flex;justify-content:space-between"><span>Signature of Student</span><span>Signature of Lab Faculty</span></p>' +
        "</div>";
      function cleanupPrint() {
        document.body.classList.remove("printing-logbook");
        window.removeEventListener("afterprint", cleanupPrint);
      }
      window.addEventListener("afterprint", cleanupPrint);
      document.body.classList.add("printing-logbook");
      window.print();
      setTimeout(cleanupPrint, 1200);
    });
  }

  const csvBtn = document.getElementById("exportLogbookCsvBtn");
  if (csvBtn) {
    csvBtn.addEventListener("click", function () {
      exps.forEach(function (/** @type {Record<string, any>} */ ex) {
        saveExpEntry(String(ex.no), false);
      });
      const st = readLogbookStore();
      const map = st.courses[code] || {};
      /** @param {string} val */
      const qCsv = function (val) {
        return '"' + String(val || "").replace(/"/g, '""') + '"';
      };
      const lines = ["Course,ExpNo,Title,Date,Observations,Result,Conclusion"];
      exps.forEach(function (/** @type {Record<string, any>} */ ex) {
        const rec = map[String(ex.no)] || {};
        lines.push(
          [code, ex.no, ex.title, rec.date || "", rec.observations || "", rec.result || "", rec.conclusion || ""]
            .map(qCsv)
            .join(",")
        );
      });
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "CS-Logbook-" + code + "-" + todayIso + ".csv";
      a.click();
      URL.revokeObjectURL(url);
      window.CS.toast("Exported " + code + " Logbook CSV");
    });
  }
}
