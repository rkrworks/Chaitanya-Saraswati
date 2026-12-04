/**
 * Render the Previous Year Papers, Split PDF Viewer, and Sample SEE Mock Timers page.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderPyqPage(data) {
  const esc = window.CS.escapeHtml;
  const fmt = window.CS.formatMath;
  const pyq = data.pyq;
  if (!pyq) return;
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
      data.courses.courses
        .filter(function (/** @type {Record<string, any>} */ c) {
          return c.type === "Theory";
        })
        .map(function (/** @type {Record<string, any>} */ c) {
          return '<option value="' + esc(c.code) + '">' + esc(c.code) + " — " + esc(c.title) + "</option>";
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
        return (
          '<tr><th scope="row" class="mono">' +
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
      '<tr><th scope="row" class="mono">26MTC01</th><td>Units I–III (Calculus, Partial Diff, DE)</td><td>Units IV–V (Numerical Methods, Interpolation)</td></tr>' +
      '<tr><th scope="row" class="mono">26PYC01</th><td>Units I–IV (Optics, Lasers, QM, Semicond)</td><td>Unit V (Quantum Computing)</td></tr>' +
      '<tr><th scope="row" class="mono">26CSC01</th><td>Units I–V (Full C syllabus overlap)</td><td>Sequence alignment updates</td></tr>' +
      '<tr><th scope="row" class="mono">26EGC01</th><td>Units I–V (Communication, Reading, Writing)</td><td>Unit V Engineering-specific tasks</td></tr>' +
      '<tr><th scope="row" class="mono">26ECC40</th><td>None in archive</td><td>Full course (Diodes/CRO, BJT/FET, Op-Amps, Sensors, LabVIEW/myRIO)</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="card">' +
      "<h3>Local PYQ Metadata Helper</h3>" +
      '<p class="muted" style="font-size:0.875rem">Select a local PDF to generate a ready-to-paste <code>data/pyq/index.json</code> entry.</p>' +
      '<div class="grid-2">' +
      '<div><label for="metaCourse" class="muted">Course</label><select id="metaCourse" class="select-input" style="width:100%">' +
      data.courses.courses
        .filter(function (/** @type {Record<string, any>} */ c) {
          return c.type === "Theory";
        })
        .map(function (/** @type {Record<string, any>} */ c) {
          return '<option value="' + c.code + '">' + c.code + "</option>";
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
  function openSplitViewer(paper) {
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
        "<h3>Side-by-Side Viewer: " +
        esc(paper.title) +
        "</h3>" +
        '<div class="row-wrap"><button type="button" id="pyqMobReaderBtn" class="btn btn--sm btn--primary">Full-Screen Reader</button><a class="btn btn--sm btn--secondary" href="../' +
        esc(paper.file) +
        '" target="_blank" rel="noopener">Open Native PDF</a><button type="button" id="closeSplitBtn" class="btn btn--sm btn--secondary">Close Viewer</button></div>' +
        "</div>" +
        '<div class="pyq-split">' +
        '<iframe class="pyq-frame" title="' +
        esc(paper.title) +
        '" src="../' +
        esc(paper.file) +
        '"></iframe>' +
        '<div class="stack">' +
        "<strong>" +
        esc(paper.course) +
        " R26 Unit Checklist (" +
        esc(paper.mappedUnits) +
        ")</strong>" +
        checklist +
        "</div>" +
        "</div>" +
        "</div>";
      const pmBtn = document.getElementById("pyqMobReaderBtn");
      if (pmBtn && window.CS_READER) {
        pmBtn.addEventListener("click", function () {
          window.CS_READER.open({
            url: "../" + paper.file,
            downloadUrl: "../" + paper.file,
            fileName: paper.file.split("/").pop() || "pyq.pdf",
            title: paper.title
          });
        });
      }
      const closeBtn = document.getElementById("closeSplitBtn");
      if (closeBtn)
        closeBtn.addEventListener("click", function () {
          host.hidden = true;
          host.innerHTML = "";
        });
      host.scrollIntoView({ behavior: "smooth" });
    });
  }

  /** @type {Record<string, ReturnType<typeof setInterval>>} */
  const mockTimers = {};

  /**
   * @param {string} paperId
   * @param {Element|null} btnEl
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

  /** @param {Record<string, any>} s */
  function printSamplePaper(s) {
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
            return (
              '<article class="card">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
              '<span class="mono badge badge--ok">' +
              esc(item.course) +
              "</span>" +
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
            if (window.CS_READER && window.innerWidth <= 900) {
              window.CS_READER.open({
                url: "../" + found.file,
                downloadUrl: "../" + found.file,
                fileName: found.file.split("/").pop() || "pyq.pdf",
                title: found.title
              });
            } else {
              openSplitViewer(found);
            }
          });
        });
      }
    }

    if (sampleGrid) {
      const sam = pyq.samplePapers.filter(function (/** @type {Record<string, any>} */ s) {
        const status = (p.pyqStatus[s.id] && p.pyqStatus[s.id].status) || "";
        const matchSubj = sVal === "all" || s.course === sVal;
        const matchStat =
          stVal === "all" ||
          (stVal === "unsolved" && status !== "Solved") ||
          (stVal === "solved" && status === "Solved");
        return matchSubj && matchStat;
      });
      sampleGrid.innerHTML = sam
        .map(function (/** @type {Record<string, any>} */ s) {
          const stObj = p.pyqStatus[s.id];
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
  }

  renderAnalyzer();
  renderDiffAndGuide();
  renderPyq();
}
