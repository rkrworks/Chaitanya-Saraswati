import { getCourseShort, getScrollBehavior, parseUnitNumber } from "../core/search.js";
import { renderSamplePapersSection } from "./pyq-samples.js";

/**
 * Render the Previous Year Papers, Split PDF Viewer, and Sample SEE Mock Timers page.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderPyqPage(data) {
  const esc = window.CS.escapeHtml;
  const pyq = data.pyq;
  if (!pyq) return;
  const allCourses = (data.courses && data.courses.courses) || [];
  const subjSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("pyqSubjectFilter"));
  const yearSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("pyqYearFilter"));
  const statusSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("pyqStatusFilter"));
  const officialGrid = document.getElementById("officialPyqGrid");
  const sampleGrid = document.getElementById("samplePyqGrid");

  const years = Array.from(
    new Set(
      pyq.officialPapers.map(function (/** @type {Record<string, any>} */ p) {
        return p.year;
      })
    )
  )
    .sort()
    .reverse();
  if (subjSel) {
    subjSel.innerHTML =
      '<option value="all">All Subjects</option>' +
      allCourses
        .filter(function (/** @type {Record<string, any>} */ c) {
          return c.type === "Theory";
        })
        .map(function (/** @type {Record<string, any>} */ c) {
          return (
            '<option value="' +
            esc(c.code) +
            '">' +
            esc(getCourseShort(c)) +
            " · " +
            esc(c.code) +
            " — " +
            esc(c.title) +
            "</option>"
          );
        })
        .join("");
    subjSel.addEventListener("change", renderPyq);
  }
  if (yearSel) {
    yearSel.innerHTML =
      '<option value="all">All Years</option>' +
      years
        .map(function (y) {
          return '<option value="' + esc(y) + '">' + esc(y) + "</option>";
        })
        .join("");
    yearSel.addEventListener("change", renderPyq);
  }
  if (statusSel) statusSel.addEventListener("change", renderPyq);

  function renderAnalyzer() {
    const host = document.getElementById("pyqAnalyzerHost");
    if (!host) return;
    /** @type {Record<string, { total: number, u1: number, u2: number, u3: number, u4: number, u5: number }>} */
    const counts = {};
    pyq.officialPapers.forEach(function (/** @type {Record<string, any>} */ p) {
      if (!counts[p.course]) counts[p.course] = { total: 0, u1: 0, u2: 0, u3: 0, u4: 0, u5: 0 };
      const row = counts[p.course];
      row.total++;
      const m = p.mappedUnits || "";
      if (/I-V|Full/i.test(m)) {
        row.u1++;
        row.u2++;
        row.u3++;
        row.u4++;
        row.u5++;
      } else if (/I-IV/i.test(m)) {
        row.u1++;
        row.u2++;
        row.u3++;
        row.u4++;
      } else if (/I-III/i.test(m)) {
        row.u1++;
        row.u2++;
        row.u3++;
      } else if (/I-II/i.test(m)) {
        row.u1++;
        row.u2++;
      }
    });
    const rowsHtml = ["26MTC01", "26PYC01", "26CSC01", "26EGC01", "26ECC40"]
      .map(function (code) {
        const c = counts[code] || { total: 0, u1: 0, u2: 0, u3: 0, u4: 0, u5: 0 };
        const cShort = getCourseShort(code, allCourses);
        return (
          '<tr><th scope="row" class="mono"><span class="subject-short">' +
          esc(cShort) +
          "</span> " +
          code +
          '</th><td class="num">' +
          c.total +
          '</td><td class="num">' +
          c.u1 +
          '</td><td class="num">' +
          c.u2 +
          '</td><td class="num">' +
          c.u3 +
          '</td><td class="num">' +
          c.u4 +
          '</td><td class="num">' +
          c.u5 +
          "</td></tr>"
        );
      })
      .join("");
    host.innerHTML =
      '<div class="card">' +
      "<h3>PYQ Unit-Coverage Frequency Analyzer</h3>" +
      '<p class="muted" style="font-size:0.875rem">Derived directly from <code>data/pyq/index.json</code> mappedUnits metadata.</p>' +
      '<div class="table-wrap"><table><caption>Official PYQ Unit Coverage Matrix</caption><thead><tr><th scope="col">Course</th><th scope="col" class="num">PDFs</th><th scope="col" class="num">U1</th><th scope="col" class="num">U2</th><th scope="col" class="num">U3</th><th scope="col" class="num">U4</th><th scope="col" class="num">U5</th></tr></thead><tbody>' +
      rowsHtml +
      "</tbody></table></div>" +
      "</div>";
  }

  function renderDiffAndGuide() {
    const host = document.getElementById("pyqToolsHost");
    if (!host) return;
    host.innerHTML =
      '<div class="grid-2">' +
      '<div class="card">' +
      "<h3>Regulation Diff Viewer (R20/R22 vs R26)</h3>" +
      '<div class="table-wrap"><table><caption>R20/R22 to R26 Topic Alignment</caption><thead><tr><th scope="col">Course</th><th scope="col">Carryover Units</th><th scope="col">Brand New in R26</th></tr></thead><tbody>' +
      '<tr><th scope="row" class="mono"><span class="subject-short">CNM</span> 26MTC01</th><td>Units I–III (Calculus, Partial Diff, DE)</td><td>Units IV–V (Numerical Methods, Interpolation)</td></tr>' +
      '<tr><th scope="row" class="mono"><span class="subject-short">OQT</span> 26PYC01</th><td>Units I–IV (Optics, Lasers, QM, Semicond)</td><td>Unit V (Quantum Computing)</td></tr>' +
      '<tr><th scope="row" class="mono"><span class="subject-short">PSPC</span> 26CSC01</th><td>Units I–V (Full C syllabus overlap)</td><td>Sequence alignment updates</td></tr>' +
      '<tr><th scope="row" class="mono"><span class="subject-short">CE</span> 26EGC01</th><td>Units I–V (Communication, Reading, Writing)</td><td>Unit V Engineering-specific tasks</td></tr>' +
      '<tr><th scope="row" class="mono"><span class="subject-short">BES</span> 26ECC40</th><td>None in archive</td><td>Full course (Diodes/CRO, BJT/FET, Op-Amps, Sensors, LabVIEW/myRIO)</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="card">' +
      "<h3>Local PYQ Metadata Helper</h3>" +
      '<p class="muted" style="font-size:0.875rem">Select a local PDF to generate a ready-to-paste <code>data/pyq/index.json</code> entry.</p>' +
      '<div class="grid-2">' +
      '<div><label for="metaCourse" class="muted">Course</label><select id="metaCourse" class="select-input" style="width:100%">' +
      allCourses
        .filter(function (/** @type {Record<string, any>} */ c) {
          return c.type === "Theory";
        })
        .map(function (/** @type {Record<string, any>} */ c) {
          return '<option value="' + esc(c.code) + '">' + esc(getCourseShort(c)) + " · " + esc(c.code) + "</option>";
        })
        .join("") +
      "</select></div>" +
      '<div><label for="metaYear" class="muted">Year</label><input id="metaYear" class="text-input" value="2026"></div>' +
      '<div><label for="metaSess" class="muted">Session</label><input id="metaSess" class="text-input" value="December 2026"></div>' +
      '<div><label for="metaReg" class="muted">Regulation</label><input id="metaReg" class="text-input" value="R26"></div>' +
      "</div>" +
      '<label for="metaPdfFile" class="muted">Local PDF File</label><input id="metaPdfFile" type="file" accept=".pdf" class="text-input">' +
      '<pre id="metaJsonOut" class="code-block" style="white-space:pre-wrap"></pre>' +
      '<button type="button" id="copyMetaBtn" class="btn btn--sm btn--secondary">Copy JSON Snippet</button>' +
      "</div>" +
      "</div>" +
      '<div class="grid-2" style="margin-top:16px">' +
      '<details class="card"><summary style="cursor:pointer;font-weight:600">PYQ Batch Offline Manifest (' +
      pyq.officialPapers.length +
      " PDFs)</summary>" +
      '<div class="table-wrap" style="margin-top:12px"><table><caption>Indexed PDF Paths</caption><thead><tr><th scope="col">Course</th><th scope="col">Relative Path</th><th scope="col">Status</th></tr></thead><tbody>' +
      pyq.officialPapers
        .map(function (/** @type {Record<string, any>} */ p) {
          return (
            '<tr><td class="mono">' +
            esc(p.course) +
            '</td><td class="mono">' +
            esc(p.file) +
            '</td><td><span class="badge badge--ok">Indexed</span></td></tr>'
          );
        })
        .join("") +
      "</tbody></table></div>" +
      "</details>" +
      '<details class="card"><summary style="cursor:pointer;font-weight:600">How to Contribute Official R26 PYQs via GitHub PR</summary>' +
      '<ol class="concept-list" style="margin-top:10px">' +
      "<li>Name the file <code>YYYY-Mon_CODE_Title.pdf</code> (e.g. <code>2026-Dec_26ECC40_BES-Main.pdf</code>).</li>" +
      "<li>Place it inside <code>pyq/&lt;COURSE_CODE&gt;/</code>.</li>" +
      "<li>Add its JSON object to <code>officialPapers</code> in <code>data/pyq/index.json</code>.</li>" +
      "<li>Run <code>python3 scripts/sync-bundle.py</code> and <code>python3 tests/check_links.py</code> before opening the PR.</li>" +
      "</ol>" +
      "</details>" +
      "</div>";

    function updateMetaSnippet() {
      const mc = /** @type {HTMLSelectElement|null} */ (document.getElementById("metaCourse"));
      const my = /** @type {HTMLInputElement|null} */ (document.getElementById("metaYear"));
      const ms = /** @type {HTMLInputElement|null} */ (document.getElementById("metaSess"));
      const mr = /** @type {HTMLInputElement|null} */ (document.getElementById("metaReg"));
      const fInput = /** @type {HTMLInputElement|null} */ (document.getElementById("metaPdfFile"));
      const outEl = document.getElementById("metaJsonOut");
      if (!mc || !my || !ms || !mr || !fInput || !outEl) return;
      const c = mc.value;
      const y = my.value.trim() || "2026";
      const s = ms.value.trim() || "December 2026";
      const r = mr.value.trim() || "R26";
      const fname = fInput.files && fInput.files[0] ? fInput.files[0].name : y + "-Dec_" + c + "_Main.pdf";
      const obj = {
        id: "pyq-" + c.toLowerCase() + "-" + y,
        course: c,
        legacyCode: c,
        title: c + " Official SEE Paper",
        year: y,
        session: s,
        regulation: r,
        mappedUnits: "Units I-V",
        file: "pyq/" + c + "/" + fname,
        source: "pyq"
      };
      outEl.textContent = JSON.stringify(obj, null, 2);
    }
    ["metaCourse", "metaYear", "metaSess", "metaReg", "metaPdfFile"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", updateMetaSnippet);
        el.addEventListener("change", updateMetaSnippet);
      }
    });
    const copyBtn = document.getElementById("copyMetaBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        const outEl = document.getElementById("metaJsonOut");
        if (outEl) window.CS.copyText(outEl.textContent || "", "PYQ JSON");
      });
    }
    updateMetaSnippet();
  }

  /** @param {Record<string, any>} paper */
  function openPyqInReader(paper) {
    const cShort = getCourseShort(paper.course, allCourses);
    const uNum = parseUnitNumber(paper.mappedUnits);
    if (window.CS_READER) {
      window.CS_READER.open({
        url: "../" + paper.file,
        downloadUrl: "../" + paper.file,
        fileName: paper.file.split("/").pop() || "pyq.pdf",
        title: paper.title,
        subtitle: (cShort ? cShort + " · " : "") + paper.course + " · " + paper.regulation + " · " + paper.session,
        courseCode: paper.course,
        courseShort: cShort,
        unit: uNum,
        showQuestions: true
      });
      return true;
    }
    return false;
  }

  /** @param {Record<string, any>} paper */
  function openSplitViewer(paper) {
    if (openPyqInReader(paper)) return;
    const host = document.getElementById("pyqSplitHost");
    if (!host) return;
    window.CS.ensureUnitLoaded(paper.course).then(function (/** @type {Record<string, any>} */ uData) {
      const checklist =
        uData && uData.units
          ? uData.units
              .map(function (/** @type {Record<string, any>} */ u) {
                const done = window.CS.isUnitComplete(paper.course, u.unit);
                return (
                  '<div class="glance-box"><strong>' +
                  esc(u.title) +
                  "</strong> (" +
                  (done ? "Completed" : "Pending") +
                  ')<p class="muted" style="font-size:0.8125rem;margin-top:4px">' +
                  esc(u.syllabusTopics) +
                  "</p></div>"
                );
              })
              .join("")
          : "";
      host.hidden = false;
      host.innerHTML =
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
        "<h3>" +
        esc(paper.title) +
        "</h3>" +
        '<div class="row-wrap"><a class="btn btn--sm btn--primary" href="../' +
        esc(paper.file) +
        '" target="_blank" rel="noopener">Open Native PDF</a><button type="button" id="closeSplitBtn" class="btn btn--sm btn--secondary">Close</button></div>' +
        "</div>" +
        '<div class="callout callout--warn" style="margin-top:8px">In-app PDF reader is not loaded yet. Use Open Native PDF above to inspect the paper.</div>' +
        '<div class="stack" style="margin-top:12px">' +
        "<strong>" +
        esc(getCourseShort(paper.course, allCourses)) +
        " · " +
        esc(paper.course) +
        " R26 Unit Checklist (" +
        esc(paper.mappedUnits) +
        ")</strong>" +
        checklist +
        "</div>" +
        "</div>";
      const closeBtn = document.getElementById("closeSplitBtn");
      if (closeBtn)
        closeBtn.addEventListener("click", function () {
          host.hidden = true;
          host.innerHTML = "";
        });
      host.scrollIntoView({ behavior: getScrollBehavior() });
    });
  }

  function renderPyq() {
    const sVal = subjSel ? subjSel.value : "all";
    const yVal = yearSel ? yearSel.value : "all";
    const stVal = statusSel ? statusSel.value : "all";
    const p = window.CS.getProgress();

    const off = pyq.officialPapers.filter(function (/** @type {Record<string, any>} */ item) {
      const status = (p.pyqStatus[item.id] && p.pyqStatus[item.id].status) || "";
      const matchSubj = sVal === "all" || item.course === sVal;
      const matchYear = yVal === "all" || item.year === yVal;
      const matchStat =
        stVal === "all" || (stVal === "unsolved" && status !== "Solved") || (stVal === "solved" && status === "Solved");
      return matchSubj && matchYear && matchStat;
    });

    if (officialGrid) {
      if (!off.length) {
        officialGrid.innerHTML =
          '<div class="callout callout--warn"><strong>No official PYQs found for this filter.</strong><div style="margin-top:8px"><button type="button" id="pyqClearBtn" class="btn btn--sm btn--secondary">Clear Filters</button></div></div>';
        const clr = document.getElementById("pyqClearBtn");
        if (clr)
          clr.addEventListener("click", function () {
            if (subjSel) subjSel.value = "all";
            if (yearSel) yearSel.value = "all";
            if (statusSel) statusSel.value = "all";
            renderPyq();
          });
      } else {
        officialGrid.innerHTML = off
          .map(function (/** @type {Record<string, any>} */ item) {
            const stObj = p.pyqStatus[item.id];
            const st = stObj ? stObj.status : "Unattempted";
            const pShort = getCourseShort(item.course, allCourses);
            return (
              '<article class="card">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
              '<span class="row-wrap" style="gap:6px">' +
              (pShort ? '<span class="subject-short">' + esc(pShort) + "</span>" : "") +
              '<span class="mono badge badge--ok">' +
              esc(item.course) +
              "</span></span>" +
              '<span class="badge badge--neutral">' +
              esc(item.regulation) +
              " · " +
              esc(item.session) +
              "</span>" +
              "</div>" +
              "<h3>" +
              esc(item.title) +
              "</h3>" +
              '<p class="muted" style="font-size:0.875rem">Legacy code: ' +
              esc(item.legacyCode) +
              " · " +
              esc(item.mappedUnits) +
              "</p>" +
              '<div class="row-wrap">' +
              '<select class="select-input pyq-status-sel" data-pyq-id="' +
              esc(item.id) +
              '" aria-label="Status for ' +
              esc(item.title) +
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
              '<button type="button" class="btn btn--sm btn--secondary" data-view-pyq="' +
              esc(item.id) +
              '">Split View</button>' +
              '<a class="btn btn--sm btn--primary" href="../' +
              esc(item.file) +
              '" data-open-pyq="' +
              esc(item.id) +
              '" target="_blank" rel="noopener">Open PDF</a>' +
              "</div>" +
              "</article>"
            );
          })
          .join("");

        officialGrid.querySelectorAll(".pyq-status-sel").forEach(function (selEl) {
          selEl.addEventListener("change", function () {
            const sInp = /** @type {HTMLSelectElement} */ (selEl);
            const pr = window.CS.getProgress();
            const id = sInp.getAttribute("data-pyq-id") || "";
            if (!sInp.value) delete pr.pyqStatus[id];
            else pr.pyqStatus[id] = { status: sInp.value, ts: new Date().toISOString() };
            window.CS.saveProgress(pr);
            window.CS.toast("PYQ status updated");
          });
        });
        officialGrid.querySelectorAll("[data-view-pyq]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            const id = btn.getAttribute("data-view-pyq");
            const found = pyq.officialPapers.find(function (/** @type {Record<string, any>} */ x) {
              return x.id === id;
            });
            if (!found) return;
            openSplitViewer(found);
          });
        });
        officialGrid.querySelectorAll("[data-open-pyq]").forEach(function (lnk) {
          lnk.addEventListener("click", function (ev) {
            if (!window.CS_READER) return;
            const id = lnk.getAttribute("data-open-pyq");
            const found = pyq.officialPapers.find(function (/** @type {Record<string, any>} */ x) {
              return x.id === id;
            });
            if (!found) return;
            ev.preventDefault();
            openPyqInReader(found);
          });
        });
      }
    }

    renderSamplePapersSection(sampleGrid, pyq, sVal, stVal, p);
  }

  renderAnalyzer();
  renderDiffAndGuide();
  renderPyq();
}
