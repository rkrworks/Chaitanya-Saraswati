(function () {
  function tokenSet(str) {
    return String(str || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(function (w) { return w.length > 2; });
  }

  function tokenOverlap(a, b) {
    const sa = tokenSet(a);
    const sb = tokenSet(b);
    if (!sa.length || !sb.length) return 0;
    const setA = {};
    sa.forEach(function (w) { setA[w] = true; });
    const setB = {};
    sb.forEach(function (w) { setB[w] = true; });
    const keysA = Object.keys(setA);
    const keysB = Object.keys(setB);
    let inter = 0;
    keysA.forEach(function (w) { if (setB[w]) inter++; });
    const union = keysA.length + keysB.length - inter;
    return union ? inter / union : 0;
  }

  function renderQuickGlance(data, esc, fmt) {
    const sel = document.getElementById("qgCourseFilter");
    const container = document.getElementById("qgContainer");
    const printBtn = document.getElementById("qgPrintBtn");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
    if (sel) {
      sel.innerHTML = '<option value="all">All 10 Semester-1 Courses</option>' +
        data.courses.courses.map(function (c) {
          return '<option value="' + esc(c.code) + '">' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
        }).join("");
      sel.addEventListener("change", renderQg);
    }
    function renderQg() {
      const filter = sel ? sel.value : "all";
      const prof = window.CS.getProgress().studentProfile || { name: "", roll: "" };
      const list = data.courses.courses.filter(function (c) { return filter === "all" || c.code === filter; });
      const headBanner = (prof.name || prof.roll)
        ? '<div class="print-only callout" style="margin-bottom:16px"><strong>CBIT R26 Semester-1 Quick Glance</strong> · Student: ' + esc(prof.name || "—") + ' · Roll No: ' + esc(prof.roll || "—") + '</div>'
        : '';
      container.innerHTML = headBanner + list.map(function (c) {
        const uData = data.units[c.code];
        if (!uData) return "";
        return '<section class="card" style="margin-bottom:24px">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid var(--line);padding-bottom:12px">' +
            '<div><span class="mono badge badge--accent">' + esc(c.code) + '</span> <h2 style="display:inline;margin-left:8px;font-size:1.35rem">' + esc(c.title) + '</h2></div>' +
            '<div class="row-wrap no-print">' +
              '<button type="button" class="btn btn--sm btn--secondary" data-qg-share="' + esc(c.code) + '">Share PNG</button>' +
              '<a class="btn btn--sm btn--secondary" href="' + esc(c.code) + '.html">Open full subject</a>' +
            '</div>' +
          '</div>' +
          '<div id="qgAudio-' + esc(c.code) + '" class="no-print" style="margin-top:8px"></div>' +
          '<div class="grid-2" style="margin-top:8px">' +
            uData.units.map(function (u) {
              return '<div class="glance-box"><h4>' + esc(u.title) + '</h4><ul>' + u.quickGlance.map(function (g) { return '<li>' + fmt(g, c.code) + '</li>'; }).join("") + '</ul></div>';
            }).join("") +
          '</div>' +
        '</section>';
      }).join("");
      list.forEach(function (c) {
        const uData = data.units[c.code];
        const aHost = document.getElementById("qgAudio-" + c.code);
        if (aHost && uData && window.CS_TOOLS && window.CS_TOOLS.renderAudioBar) {
          const segs = [];
          uData.units.forEach(function (u) {
            segs.push(u.title + ". " + (u.quickGlance || []).join(". "));
          });
          window.CS_TOOLS.renderAudioBar(aHost, segs, { label: "Listen " + c.code });
        }
      });
      container.querySelectorAll("[data-qg-share]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const cc = btn.getAttribute("data-qg-share");
          const cObj = data.courses.courses.find(function (x) { return x.code === cc; });
          const uData = data.units[cc];
          if (!cObj || !uData || !window.CS_TOOLS || !window.CS_TOOLS.shareStudyCard) return;
          const pts = uData.units.map(function (u) { return "U" + u.unit + ": " + ((u.quickGlance && u.quickGlance[0]) || u.title); });
          window.CS_TOOLS.shareStudyCard({
            badge: cc + " QUICK GLANCE",
            title: cObj.title,
            lines: pts.slice(0, 6),
            url: location.href.split("?")[0].replace("quick-glance.html", cc + ".html"),
            filename: cc + "-quick-glance"
          });
        });
      });
    }
    renderQg();
  }

  function renderPyqPage(data, esc, fmt) {
    const pyq = data.pyq;
    if (!pyq) return;
    const subjSel = document.getElementById("pyqSubjectFilter");
    const yearSel = document.getElementById("pyqYearFilter");
    const statusSel = document.getElementById("pyqStatusFilter");
    const officialGrid = document.getElementById("officialPyqGrid");
    const sampleGrid = document.getElementById("samplePyqGrid");

    const years = Array.from(new Set(pyq.officialPapers.map(function (p) { return p.year; }))).sort().reverse();
    if (subjSel) {
      subjSel.innerHTML = '<option value="all">All Subjects</option>' +
        data.courses.courses.filter(function (c) { return c.type === "Theory"; }).map(function (c) {
          return '<option value="' + esc(c.code) + '">' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
        }).join("");
      subjSel.addEventListener("change", renderPyq);
    }
    if (yearSel) {
      yearSel.innerHTML = '<option value="all">All Years</option>' + years.map(function (y) { return '<option value="' + esc(y) + '">' + esc(y) + '</option>'; }).join("");
      yearSel.addEventListener("change", renderPyq);
    }
    if (statusSel) statusSel.addEventListener("change", renderPyq);

    function renderAnalyzer() {
      const host = document.getElementById("pyqAnalyzerHost");
      if (!host) return;
      const counts = {};
      pyq.officialPapers.forEach(function (p) {
        if (!counts[p.course]) counts[p.course] = { total: 0, u1: 0, u2: 0, u3: 0, u4: 0, u5: 0 };
        const row = counts[p.course];
        row.total++;
        const m = p.mappedUnits || "";
        if (/I-V|Full/i.test(m)) { row.u1++; row.u2++; row.u3++; row.u4++; row.u5++; }
        else if (/I-IV/i.test(m)) { row.u1++; row.u2++; row.u3++; row.u4++; }
        else if (/I-III/i.test(m)) { row.u1++; row.u2++; row.u3++; }
        else if (/I-II/i.test(m)) { row.u1++; row.u2++; }
      });
      const rowsHtml = ["26MTC01", "26PYC01", "26CSC01", "26EGC01", "26ECC40"].map(function (code) {
        const c = counts[code] || { total: 0, u1: 0, u2: 0, u3: 0, u4: 0, u5: 0 };
        return '<tr><th scope="row" class="mono">' + code + '</th><td class="num">' + c.total + '</td><td class="num">' + c.u1 + '</td><td class="num">' + c.u2 + '</td><td class="num">' + c.u3 + '</td><td class="num">' + c.u4 + '</td><td class="num">' + c.u5 + '</td></tr>';
      }).join("");
      host.innerHTML =
        '<div class="card">' +
          '<h3>PYQ Unit-Coverage Frequency Analyzer</h3>' +
          '<p class="muted" style="font-size:0.875rem">Derived directly from <code>data/pyq/index.json</code> mappedUnits metadata.</p>' +
          '<div class="table-wrap"><table><caption>Official PYQ Unit Coverage Matrix</caption><thead><tr><th scope="col">Course</th><th scope="col" class="num">PDFs</th><th scope="col" class="num">U1</th><th scope="col" class="num">U2</th><th scope="col" class="num">U3</th><th scope="col" class="num">U4</th><th scope="col" class="num">U5</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '</div>';
    }

    function renderDiffAndGuide() {
      const host = document.getElementById("pyqToolsHost");
      if (!host) return;
      host.innerHTML =
        '<div class="grid-2">' +
          '<div class="card">' +
            '<h3>Regulation Diff Viewer (R20/R22 vs R26)</h3>' +
            '<div class="table-wrap"><table><caption>R20/R22 to R26 Topic Alignment</caption><thead><tr><th scope="col">Course</th><th scope="col">Carryover Units</th><th scope="col">Brand New in R26</th></tr></thead><tbody>' +
              '<tr><th scope="row" class="mono">26MTC01</th><td>Units I–III (Calculus, Partial Diff, DE)</td><td>Units IV–V (Numerical Methods, Interpolation)</td></tr>' +
              '<tr><th scope="row" class="mono">26PYC01</th><td>Units I–IV (Optics, Lasers, QM, Semicond)</td><td>Unit V (Quantum Computing)</td></tr>' +
              '<tr><th scope="row" class="mono">26CSC01</th><td>Units I–V (Full C syllabus overlap)</td><td>Sequence alignment updates</td></tr>' +
              '<tr><th scope="row" class="mono">26EGC01</th><td>Units I–V (Communication, Reading, Writing)</td><td>Unit V Engineering-specific tasks</td></tr>' +
              '<tr><th scope="row" class="mono">26ECC40</th><td>None in archive</td><td>Full course (Diodes/CRO, BJT/FET, Op-Amps, Sensors, LabVIEW/myRIO)</td></tr>' +
            '</tbody></table></div>' +
          '</div>' +
          '<div class="card">' +
            '<h3>Local PYQ Metadata Helper</h3>' +
            '<p class="muted" style="font-size:0.875rem">Select a local PDF to generate a ready-to-paste <code>data/pyq/index.json</code> entry.</p>' +
            '<div class="grid-2">' +
              '<div><label for="metaCourse" class="muted">Course</label><select id="metaCourse" class="select-input" style="width:100%">' +
                data.courses.courses.filter(function (c) { return c.type === "Theory"; }).map(function (c) { return '<option value="' + c.code + '">' + c.code + '</option>'; }).join("") +
              '</select></div>' +
              '<div><label for="metaYear" class="muted">Year</label><input id="metaYear" class="text-input" value="2026"></div>' +
              '<div><label for="metaSess" class="muted">Session</label><input id="metaSess" class="text-input" value="December 2026"></div>' +
              '<div><label for="metaReg" class="muted">Regulation</label><input id="metaReg" class="text-input" value="R26"></div>' +
            '</div>' +
            '<label for="metaPdfFile" class="muted">Local PDF File</label><input id="metaPdfFile" type="file" accept=".pdf" class="text-input">' +
            '<pre id="metaJsonOut" class="code-block" style="white-space:pre-wrap"></pre>' +
            '<button type="button" id="copyMetaBtn" class="btn btn--sm btn--secondary">Copy JSON Snippet</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:16px">' +
          '<details class="card"><summary style="cursor:pointer;font-weight:600">PYQ Batch Offline Manifest (' + pyq.officialPapers.length + ' PDFs)</summary>' +
            '<div class="table-wrap" style="margin-top:12px"><table><caption>Indexed PDF Paths</caption><thead><tr><th scope="col">Course</th><th scope="col">Relative Path</th><th scope="col">Status</th></tr></thead><tbody>' +
              pyq.officialPapers.map(function (p) {
                return '<tr><td class="mono">' + esc(p.course) + '</td><td class="mono">' + esc(p.file) + '</td><td><span class="badge badge--ok">Indexed</span></td></tr>';
              }).join("") +
            '</tbody></table></div>' +
          '</details>' +
          '<details class="card"><summary style="cursor:pointer;font-weight:600">How to Contribute Official R26 PYQs via GitHub PR</summary>' +
            '<ol class="concept-list" style="margin-top:10px">' +
              '<li>Name the file <code>YYYY-Mon_CODE_Title.pdf</code> (e.g. <code>2026-Dec_26ECC40_BES-Main.pdf</code>).</li>' +
              '<li>Place it inside <code>pyq/&lt;COURSE_CODE&gt;/</code>.</li>' +
              '<li>Add its JSON object to <code>officialPapers</code> in <code>data/pyq/index.json</code>.</li>' +
              '<li>Run <code>python3 scripts/sync-bundle.py</code> and <code>python3 tests/check_links.py</code> before opening the PR.</li>' +
            '</ol>' +
          '</details>' +
        '</div>';

      function updateMetaSnippet() {
        const c = document.getElementById("metaCourse").value;
        const y = document.getElementById("metaYear").value.trim() || "2026";
        const s = document.getElementById("metaSess").value.trim() || "December 2026";
        const r = document.getElementById("metaReg").value.trim() || "R26";
        const fInput = document.getElementById("metaPdfFile");
        const fname = (fInput.files && fInput.files[0]) ? fInput.files[0].name : (y + "-Dec_" + c + "_Main.pdf");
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
        document.getElementById("metaJsonOut").textContent = JSON.stringify(obj, null, 2);
      }
      ["metaCourse","metaYear","metaSess","metaReg","metaPdfFile"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", updateMetaSnippet);
        document.getElementById(id).addEventListener("change", updateMetaSnippet);
      });
      document.getElementById("copyMetaBtn").addEventListener("click", function () {
        window.CS.copyText(document.getElementById("metaJsonOut").textContent, "PYQ JSON");
      });
      updateMetaSnippet();
    }

    function openSplitViewer(paper) {
      const host = document.getElementById("pyqSplitHost");
      if (!host) return;
      window.CS.ensureUnitLoaded(paper.course).then(function (uData) {
        const checklist = (uData && uData.units) ? uData.units.map(function (u) {
          const done = window.CS.isUnitComplete(paper.course, u.unit);
          return '<div class="glance-box"><strong>' + esc(u.title) + '</strong> (' + (done ? "Completed" : "Pending") + ')<p class="muted" style="font-size:0.8125rem;margin-top:4px">' + esc(u.syllabusTopics) + '</p></div>';
        }).join("") : "";
        host.hidden = false;
        host.innerHTML =
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
              '<h3>Side-by-Side Viewer: ' + esc(paper.title) + '</h3>' +
              '<div class="row-wrap"><button type="button" id="pyqMobReaderBtn" class="btn btn--sm btn--primary">Full-Screen Reader</button><a class="btn btn--sm btn--secondary" href="../' + esc(paper.file) + '" target="_blank" rel="noopener">Open Native PDF</a><button type="button" id="closeSplitBtn" class="btn btn--sm btn--secondary">Close Viewer</button></div>' +
            '</div>' +
            '<div class="pyq-split">' +
              '<iframe class="pyq-frame" title="' + esc(paper.title) + '" src="../' + esc(paper.file) + '"></iframe>' +
              '<div class="stack">' +
                '<strong>' + esc(paper.course) + ' R26 Unit Checklist (' + esc(paper.mappedUnits) + ')</strong>' +
                checklist +
              '</div>' +
            '</div>' +
          '</div>';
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
        document.getElementById("closeSplitBtn").addEventListener("click", function () { host.hidden = true; host.innerHTML = ""; });
        host.scrollIntoView({ behavior: "smooth" });
      });
    }

    const mockTimers = {};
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

    function printSamplePaper(s) {
      let host = document.getElementById("samplePrintHost");
      if (!host) {
        host = document.createElement("section");
        host.id = "samplePrintHost";
        document.getElementById("main").appendChild(host);
      }
      host.innerHTML =
        '<div style="padding:24px;font-family:serif;color:#000">' +
          '<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:16px">' +
            '<h2>CHAITANYA BHARATHI INSTITUTE OF TECHNOLOGY (AUTONOMOUS)</h2>' +
            '<p>B.E. / B.Tech Semester-I (R26 Model Sample Paper — Not Official PYQ)</p>' +
            '<h3>' + esc(s.course) + ' — ' + esc(s.title) + '</h3>' +
            '<p><strong>Time: 3 Hours</strong> &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Max Marks: ' + esc(s.maxMarks) + '</strong></p>' +
          '</div>' +
          '<h4>PART - A (Short Answer Questions)</h4>' +
          '<ol>' + s.partA.map(function (q) { return '<li style="margin-bottom:8px">' + fmt(q, s.course) + '</li>'; }).join("") + '</ol>' +
          '<h4 style="margin-top:20px">PART - B (Long Answer / Numericals)</h4>' +
          '<ol>' + s.partB.map(function (q) { return '<li style="margin-bottom:10px">' + fmt(q, s.course) + '</li>'; }).join("") + '</ol>' +
        '</div>';
      document.body.classList.add("printing-sample-paper");
      window.print();
      setTimeout(function () { document.body.classList.remove("printing-sample-paper"); }, 500);
    }

    function renderPyq() {
      const sVal = subjSel ? subjSel.value : "all";
      const yVal = yearSel ? yearSel.value : "all";
      const stVal = statusSel ? statusSel.value : "all";
      const p = window.CS.getProgress();

      const off = pyq.officialPapers.filter(function (item) {
        const status = (p.pyqStatus[item.id] && p.pyqStatus[item.id].status) || "";
        const matchSubj = sVal === "all" || item.course === sVal;
        const matchYear = yVal === "all" || item.year === yVal;
        const matchStat = stVal === "all" || (stVal === "unsolved" && status !== "Solved") || (stVal === "solved" && status === "Solved");
        return matchSubj && matchYear && matchStat;
      });

      if (officialGrid) {
        if (!off.length) {
          officialGrid.innerHTML = '<div class="callout callout--warn"><strong>No official PYQs found for this filter.</strong><div style="margin-top:8px"><button type="button" id="pyqClearBtn" class="btn btn--sm btn--secondary">Clear Filters</button></div></div>';
          const clr = document.getElementById("pyqClearBtn");
          if (clr) clr.addEventListener("click", function () { subjSel.value = "all"; yearSel.value = "all"; if (statusSel) statusSel.value = "all"; renderPyq(); });
        } else {
          officialGrid.innerHTML = off.map(function (item) {
            const stObj = p.pyqStatus[item.id];
            const st = stObj ? stObj.status : "Unattempted";
            return '<article class="card">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                '<span class="mono badge badge--ok">' + esc(item.course) + '</span>' +
                '<span class="badge badge--neutral">' + esc(item.regulation) + ' · ' + esc(item.session) + '</span>' +
              '</div>' +
              '<h3>' + esc(item.title) + '</h3>' +
              '<p class="muted" style="font-size:0.875rem">Legacy code: ' + esc(item.legacyCode) + ' · ' + esc(item.mappedUnits) + '</p>' +
              '<div class="row-wrap">' +
                '<select class="select-input pyq-status-sel" data-pyq-id="' + esc(item.id) + '" aria-label="Status for ' + esc(item.title) + '">' +
                  '<option value=""' + (st === "Unattempted" ? " selected" : "") + '>Unattempted</option>' +
                  '<option value="Attempted"' + (st === "Attempted" ? " selected" : "") + '>Attempted</option>' +
                  '<option value="Solved"' + (st === "Solved" ? " selected" : "") + '>Solved</option>' +
                '</select>' +
                '<button type="button" class="btn btn--sm btn--secondary" data-view-pyq="' + esc(item.id) + '">Split View</button>' +
                '<a class="btn btn--sm btn--primary" href="../' + esc(item.file) + '" target="_blank" rel="noopener">Open PDF</a>' +
              '</div>' +
            '</article>';
          }).join("");

          officialGrid.querySelectorAll(".pyq-status-sel").forEach(function (sel) {
            sel.addEventListener("change", function () {
              const pr = window.CS.getProgress();
              const id = sel.getAttribute("data-pyq-id");
              if (!sel.value) delete pr.pyqStatus[id];
              else pr.pyqStatus[id] = { status: sel.value, ts: new Date().toISOString() };
              window.CS.saveProgress(pr);
              window.CS.toast("PYQ status updated");
            });
          });
          officialGrid.querySelectorAll("[data-view-pyq]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              const id = btn.getAttribute("data-view-pyq");
              const found = pyq.officialPapers.find(function (x) { return x.id === id; });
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
        const sam = pyq.samplePapers.filter(function (s) {
          const status = (p.pyqStatus[s.id] && p.pyqStatus[s.id].status) || "";
          const matchSubj = sVal === "all" || s.course === sVal;
          const matchStat = stVal === "all" || (stVal === "unsolved" && status !== "Solved") || (stVal === "solved" && status === "Solved");
          return matchSubj && matchStat;
        });
        sampleGrid.innerHTML = sam.map(function (s) {
          const stObj = p.pyqStatus[s.id];
          const st = stObj ? stObj.status : "Unattempted";
          return '<article class="card" id="' + esc(s.id) + '">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center">' +
              '<div class="row-wrap"><span class="mono badge badge--warn">' + esc(s.course) + '</span><span class="badge badge--warn">' + esc(s.label) + '</span></div>' +
              '<div class="row-wrap">' +
                '<span id="mockTimer-' + esc(s.id) + '" class="badge badge--accent mono">3:00:00</span>' +
                '<button type="button" class="btn btn--sm btn--secondary" data-mock-start="' + esc(s.id) + '">Start 3h SEE Timer</button>' +
                '<button type="button" class="btn btn--sm btn--primary" data-print-sample="' + esc(s.id) + '">Print Exam Paper</button>' +
              '</div>' +
            '</div>' +
            '<div id="mockWarn-' + esc(s.id) + '" class="callout callout--warn" hidden><strong>15-Minute Warning:</strong> Under 15 minutes remaining on your 3-hour SEE mock timer.</div>' +
            '<h3>' + esc(s.title) + '</h3>' +
            '<div class="row-wrap">' +
              '<span class="muted" style="font-size:0.875rem">Duration: ' + esc(s.duration) + ' · Max Marks: ' + esc(s.maxMarks) + '</span>' +
              '<select class="select-input sample-status-sel" data-pyq-id="' + esc(s.id) + '" aria-label="Status for ' + esc(s.title) + '">' +
                '<option value=""' + (st === "Unattempted" ? " selected" : "") + '>Unattempted</option>' +
                '<option value="Attempted"' + (st === "Attempted" ? " selected" : "") + '>Attempted</option>' +
                '<option value="Solved"' + (st === "Solved" ? " selected" : "") + '>Solved</option>' +
              '</select>' +
            '</div>' +
            '<div><strong>Part A (Short Answer):</strong><ol class="concept-list" style="margin-top:6px">' + s.partA.map(function (q) { return '<li>' + fmt(q, s.course) + '</li>'; }).join("") + '</ol></div>' +
            '<div><strong>Part B (Long Answer / Numericals):</strong><ol class="concept-list" style="margin-top:6px">' + s.partB.map(function (q) { return '<li>' + fmt(q, s.course) + '</li>'; }).join("") + '</ol></div>' +
          '</article>';
        }).join("");

        sampleGrid.querySelectorAll("[data-print-sample]").forEach(function (b) {
          b.addEventListener("click", function () {
            const found = pyq.samplePapers.find(function (x) { return x.id === b.getAttribute("data-print-sample"); });
            if (found) printSamplePaper(found);
          });
        });
        sampleGrid.querySelectorAll("[data-mock-start]").forEach(function (b) {
          const id = b.getAttribute("data-mock-start");
          if (sessionStorage.getItem("cs_see_mock_" + id)) startSampleTimer(id, b);
          b.addEventListener("click", function () {
            sessionStorage.removeItem("cs_see_mock_" + id);
            startSampleTimer(id, b);
          });
        });
        sampleGrid.querySelectorAll(".sample-status-sel").forEach(function (sel) {
          sel.addEventListener("change", function () {
            const pr = window.CS.getProgress();
            const id = sel.getAttribute("data-pyq-id");
            if (!sel.value) delete pr.pyqStatus[id];
            else pr.pyqStatus[id] = { status: sel.value, ts: new Date().toISOString() };
            window.CS.saveProgress(pr);
          });
        });
      }
    }

    renderAnalyzer();
    renderDiffAndGuide();
    renderPyq();
  }

  function marksToGradePoint(total) {
    if (total >= 90) return { gp: 10, letter: "O" };
    if (total >= 80) return { gp: 9, letter: "A+" };
    if (total >= 70) return { gp: 8, letter: "A" };
    if (total >= 60) return { gp: 7, letter: "B+" };
    if (total >= 50) return { gp: 6, letter: "B" };
    if (total >= 45) return { gp: 5, letter: "C" };
    if (total >= 40) return { gp: 4, letter: "P" };
    return { gp: 0, letter: "F" };
  }

  function renderProgressPage(data, esc) {
    function renderProgress() {
      const p = window.CS.getProgress();
      const courses = data.courses.courses;
      let totalUnits = 0;
      let doneUnits = 0;
      courses.forEach(function (c) {
        const comp = window.CS.getCourseCompletion(c.code);
        totalUnits += comp.total;
        doneUnits += comp.done;
      });
      const overallPct = totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0;
      const avgQuiz = p.quizAttempts.length ? Math.round(p.quizAttempts.reduce(function (a, b) { return a + b.pct; }, 0) / p.quizAttempts.length) : 0;
      const pomoMins = (p.pomodoro && p.pomodoro.totalMinutes) || 0;

      document.getElementById("progSummary").innerHTML =
        '<div class="card"><div class="stat-val">' + overallPct + '%</div><div class="stat-label">Unit Completion (' + doneUnits + '/' + totalUnits + ')</div></div>' +
        '<div class="card"><div class="stat-val">' + p.quizAttempts.length + '</div><div class="stat-label">MCQ Quizzes (' + avgQuiz + '% avg)</div></div>' +
        '<div class="card"><div class="stat-val">' + (p.streak ? p.streak.current : 0) + 'd</div><div class="stat-label">Streak (Best: ' + (p.streak ? p.streak.longest : 0) + 'd)</div></div>' +
        '<div class="card"><div class="stat-val">' + pomoMins + 'm</div><div class="stat-label">Pomodoro Focus Minutes</div></div>';

      const weeklyHost = document.getElementById("weeklyReportHost");
      if (weeklyHost) {
        const now = new Date();
        const cutoffMs = now.getTime() - 6 * 86400000;
        const days = [];
        for (let di = 6; di >= 0; di--) {
          const dt = new Date(now.getTime() - di * 86400000);
          const iso = dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
          const shortLbl = dt.toLocaleDateString("en-US", { weekday: "short" });
          days.push({ iso: iso, shortLabel: shortLbl, scores: [], minutes: 0 });
        }
        const dayMap = {};
        days.forEach(function (d) { dayMap[d.iso] = d; });

        const courseMins = {};
        courses.forEach(function (c) { courseMins[c.code] = 0; });
        const sessions = (p.pomodoro && Array.isArray(p.pomodoro.sessions)) ? p.pomodoro.sessions : [];
        let weekMinutesTotal = 0;
        sessions.forEach(function (s) {
          if (!s || !s.date) return;
          const t = Date.parse(s.date);
          if (!isNaN(t) && t >= cutoffMs - 86400000) {
            const m = Number(s.minutes) || 0;
            weekMinutesTotal += m;
            if (s.course) courseMins[s.course] = (courseMins[s.course] || 0) + m;
            const k = String(s.date).slice(0, 10);
            if (dayMap[k]) dayMap[k].minutes += m;
          }
        });
        if (weekMinutesTotal === 0 && pomoMins > 0 && p.pomodoro && p.pomodoro.byCourse) {
          Object.keys(p.pomodoro.byCourse).forEach(function (cCode) {
            const m = Number(p.pomodoro.byCourse[cCode]) || 0;
            courseMins[cCode] = (courseMins[cCode] || 0) + m;
            weekMinutesTotal += m;
          });
        }

        const allAttempts = (p.quizAttempts || []).concat(p.revisionAttempts || []);
        let weekQuizCount = 0;
        let weekScoreSum = 0;
        allAttempts.forEach(function (a) {
          if (!a || !a.date) return;
          const k = String(a.date).slice(0, 10);
          if (dayMap[k]) {
            dayMap[k].scores.push(Number(a.pct) || 0);
            weekQuizCount += 1;
            weekScoreSum += Number(a.pct) || 0;
          }
        });
        days.forEach(function (d) {
          d.accuracy = d.scores.length ? Math.round(d.scores.reduce(function (x, y) { return x + y; }, 0) / d.scores.length) : null;
        });
        const weekAvgAcc = weekQuizCount ? Math.round(weekScoreSum / weekQuizCount) : null;

        const barList = courses.map(function (c) {
          return { code: c.code, title: c.title, minutes: courseMins[c.code] || 0 };
        }).sort(function (a, b) { return b.minutes - a.minutes; }).slice(0, 6);
        const maxBar = Math.max(10, barList.reduce(function (m, b) { return Math.max(m, b.minutes); }, 0));

        const barSvgRows = barList.map(function (b, idx) {
          const y = 16 + idx * 32;
          const barW = b.minutes > 0 ? Math.max(10, Math.round((b.minutes / maxBar) * 260)) : 4;
          return '<g>' +
            '<text x="0" y="' + (y + 14) + '">' + esc(b.code) + '</text>' +
            '<rect class="cs-bar-bg" x="88" y="' + y + '" width="260" height="18" rx="4"></rect>' +
            '<rect class="' + (b.minutes > 0 ? "cs-bar-fill" : "cs-bar-empty") + '" x="88" y="' + y + '" width="' + barW + '" height="18" rx="4"></rect>' +
            '<text x="358" y="' + (y + 14) + '">' + b.minutes + 'm</text>' +
          '</g>';
        }).join("");

        const pts = [];
        const dotEls = [];
        const dayLabels = [];
        days.forEach(function (d, i) {
          const px = 34 + i * 58;
          dayLabels.push('<text x="' + (px - 12) + '" y="146">' + esc(d.shortLabel) + '</text>');
          if (d.accuracy !== null) {
            const py = 114 - Math.round((d.accuracy / 100) * 92);
            pts.push(px + "," + py);
            dotEls.push('<circle class="cs-line-dot" cx="' + px + '" cy="' + py + '" r="4.5"></circle>');
            dotEls.push('<text x="' + (px - 10) + '" y="' + Math.max(12, py - 9) + '">' + d.accuracy + '%</text>');
          }
        });
        const lineSvg =
          '<svg class="cs-report-svg" viewBox="0 0 420 156" role="img" aria-label="7-day quiz accuracy line chart">' +
            '<line class="cs-line-axis" x1="24" y1="22" x2="24" y2="120"></line>' +
            '<line class="cs-line-axis" x1="24" y1="120" x2="396" y2="120"></line>' +
            '<text x="0" y="26">100%</text>' +
            '<text x="4" y="122">0%</text>' +
            (pts.length > 1 ? '<polyline class="cs-line-path" points="' + pts.join(" ") + '"></polyline>' : '') +
            dotEls.join("") +
            dayLabels.join("") +
          '</svg>';

        const activeDaysCount = days.filter(function (d) { return d.minutes > 0 || d.scores.length > 0; }).length;
        const reportTextSummary = [
          "Chaitanya Saraswati — This Week (" + days[0].iso + " to " + days[6].iso + ")",
          "Focus time: " + weekMinutesTotal + " min across " + activeDaysCount + "/7 active days",
          "Quizzes completed: " + weekQuizCount + (weekAvgAcc !== null ? " (Avg accuracy: " + weekAvgAcc + "%)" : ""),
          "Streak: " + (p.streak ? p.streak.current : 0) + "d current (Best: " + (p.streak ? p.streak.longest : 0) + "d)",
          "Top courses: " + barList.slice(0, 4).map(function (b) { return b.code + " " + b.minutes + "m"; }).join(", ")
        ].join("\n");

        weeklyHost.innerHTML =
          '<article class="card" aria-labelledby="weeklyReportHeading">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
              '<div>' +
                '<span class="badge badge--accent mono">' + esc(days[0].iso) + ' &ndash; ' + esc(days[6].iso) + '</span>' +
                '<h2 id="weeklyReportHeading" style="margin-top:6px">This week</h2>' +
                '<p class="muted" style="font-size:0.9375rem">' +
                  weekMinutesTotal + ' focus mins · ' + weekQuizCount + ' quizzes (' + (weekAvgAcc !== null ? weekAvgAcc + '% avg accuracy' : 'no quizzes logged yet') + ') · Streak ' + (p.streak ? p.streak.current : 0) + 'd (' + activeDaysCount + '/7 days active)' +
                '</p>' +
              '</div>' +
              '<div class="row-wrap no-print">' +
                '<button type="button" id="copyWeeklyReportBtn" class="btn btn--sm btn--secondary">Copy as text</button>' +
                '<button type="button" id="saveWeeklyReportPngBtn" class="btn btn--sm btn--primary">Save as PNG</button>' +
              '</div>' +
            '</div>' +
            '<div class="grid-2" style="margin-top:14px">' +
              '<div class="card" style="padding:14px">' +
                '<h3 style="font-size:1rem;margin-bottom:8px">Study Time per Course (min)</h3>' +
                '<svg class="cs-report-svg" viewBox="0 0 420 ' + (24 + barList.length * 32) + '" role="img" aria-label="Study minutes per course bar chart">' + barSvgRows + '</svg>' +
              '</div>' +
              '<div class="card" style="padding:14px">' +
                '<h3 style="font-size:1rem;margin-bottom:8px">7-Day Quiz Accuracy Trend</h3>' +
                lineSvg +
              '</div>' +
            '</div>' +
            '<table class="sr-only"><caption>Weekly Study Report Data</caption>' +
              '<thead><tr><th scope="col">Metric</th><th scope="col">Value</th></tr></thead>' +
              '<tbody>' +
                barList.map(function (b) { return '<tr><th scope="row">' + esc(b.code) + ' Focus Minutes</th><td>' + b.minutes + ' min</td></tr>'; }).join("") +
                days.map(function (d) { return '<tr><th scope="row">' + esc(d.iso) + ' Accuracy</th><td>' + (d.accuracy !== null ? d.accuracy + '%' : 'No quizzes') + '</td></tr>'; }).join("") +
              '</tbody>' +
            '</table>' +
          '</article>';

        document.getElementById("copyWeeklyReportBtn").addEventListener("click", function () {
          window.CS.copyText(reportTextSummary, "Weekly report");
        });
        document.getElementById("saveWeeklyReportPngBtn").addEventListener("click", function () {
          if (window.CS_TOOLS && window.CS_TOOLS.renderStudyReportPng) {
            window.CS_TOOLS.renderStudyReportPng({
              title: "This week at a glance",
              subtitle: days[0].iso + " to " + days[6].iso + " · CBIT R26",
              kpis: [
                { value: weekMinutesTotal + "m", label: "Focus Minutes" },
                { value: weekAvgAcc !== null ? weekAvgAcc + "%" : "—", label: "7-Day Accuracy" },
                { value: ((p.streak && p.streak.current) || 0) + "d", label: "Current Streak" }
              ],
              bars: barList,
              days: days,
              footer: location.href
            });
          } else {
            window.CS.copyText(reportTextSummary, "Weekly report");
          }
        });
      }

      document.getElementById("progCourses").innerHTML = courses.map(function (c) {
        const comp = window.CS.getCourseCompletion(c.code);
        const ready = window.CS.getCourseReadiness(c.code);
        const mins = (p.pomodoro && p.pomodoro.byCourse && p.pomodoro.byCourse[c.code]) || 0;
        return '<a class="card" href="' + esc(c.code) + '.html">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="mono badge badge--accent">' + esc(c.code) + '</span><span class="mono">' + comp.done + '/' + comp.total + ' (' + comp.pct + '%)</span></div>' +
          '<h3>' + esc(c.title) + '</h3>' +
          '<div class="meta-row"><span>Readiness: ' + ready.score + '/100</span><span>Focus: ' + mins + 'm</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + comp.pct + '%"></div></div>' +
        '</a>';
      }).join("");

      const hmHost = document.getElementById("progHeatmap");
      if (hmHost) {
        const cells = [];
        courses.forEach(function (c) {
          const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
          for (let u = 1; u <= count; u++) {
            const attempts = p.quizAttempts.filter(function (a) { return a.course === c.code && Number(a.unit) === u; });
            const avg = attempts.length ? Math.round(attempts.reduce(function (s, a) { return s + a.pct; }, 0) / attempts.length) : null;
            const cls = avg === null ? "hm-none" : (avg >= 75 ? "hm-high" : (avg >= 50 ? "hm-mid" : "hm-low"));
            cells.push('<div class="heatmap-cell ' + cls + '"><span class="mono" style="font-size:0.8125rem;font-weight:600">' + esc(c.code) + ' U' + u + '</span><span class="mono" style="font-size:1.125rem;font-weight:600">' + (avg === null ? "—" : avg + "%") + '</span></div>');
          }
        });
        hmHost.innerHTML = '<div class="heatmap-grid">' + cells.join("") + '</div>';
      }

      const sgpaHost = document.getElementById("sgpaHost");
      if (sgpaHost) {
        sgpaHost.innerHTML =
          '<div class="table-wrap"><table><caption>CBIT R26 Semester-1 SGPA Estimator (20.5 Credits)</caption><thead><tr><th scope="col">Course</th><th scope="col" class="num">Credits</th><th scope="col">CIE (Max)</th><th scope="col">SEE (Max)</th><th scope="col" class="num">Grade</th></tr></thead><tbody>' +
            courses.map(function (c) {
              return '<tr><th scope="row" class="mono">' + esc(c.code) + '</th><td class="num">' + c.credits + '</td>' +
                '<td><input type="number" class="text-input sgpa-cie" data-code="' + esc(c.code) + '" min="0" max="' + c.cie + '" value="' + Math.round(c.cie * 0.85) + '" aria-label="' + esc(c.code) + ' CIE"></td>' +
                '<td><input type="number" class="text-input sgpa-see" data-code="' + esc(c.code) + '" min="0" max="' + c.see + '" value="' + Math.round(c.see * 0.8) + '" aria-label="' + esc(c.code) + ' SEE"></td>' +
                '<td class="num mono" id="sgpaGrade-' + esc(c.code) + '">—</td></tr>';
            }).join("") +
          '</tbody></table></div>' +
          '<div id="sgpaResult" class="callout callout--ok" style="margin-top:12px"></div>';

        function calcSgpa() {
          let totalPts = 0;
          let totalCr = 0;
          courses.forEach(function (c) {
            const cieEl = sgpaHost.querySelector('.sgpa-cie[data-code="' + c.code + '"]');
            const seeEl = sgpaHost.querySelector('.sgpa-see[data-code="' + c.code + '"]');
            const cie = Math.min(c.cie, Math.max(0, Number(cieEl.value) || 0));
            const see = Math.min(c.see, Math.max(0, Number(seeEl.value) || 0));
            const g = marksToGradePoint(cie + see);
            totalPts += g.gp * c.credits;
            totalCr += c.credits;
            const gCell = document.getElementById("sgpaGrade-" + c.code);
            if (gCell) gCell.textContent = g.letter + " (" + g.gp + ")";
          });
          const sgpa = totalCr ? (totalPts / totalCr).toFixed(2) : "0.00";
          document.getElementById("sgpaResult").innerHTML = '<strong>Estimated Semester-1 SGPA: ' + sgpa + ' / 10.00</strong> (Total Credits: ' + totalCr + ')';
        }
        sgpaHost.querySelectorAll("input").forEach(function (inp) { inp.addEventListener("input", calcSgpa); });
        calcSgpa();
      }

      const planHost = document.getElementById("plannerHost");
      if (planHost) {
        const plan = p.studyPlan || { days: 7, items: [] };
        function renderPlanItems() {
          const cur = window.CS.getProgress().studyPlan;
          if (!cur.items || !cur.items.length) {
            return '<p class="muted">Click "Generate 7-Day Plan" or "Generate 14-Day Plan" to distribute incomplete units across days.</p>';
          }
          return '<ul class="concept-list" style="list-style:none;padding-left:0">' + cur.items.map(function (it, idx) {
            return '<li style="margin-bottom:8px"><label class="row-wrap" style="cursor:pointer"><input type="checkbox" class="plan-chk" data-plan-idx="' + idx + '"' + (it.done ? " checked" : "") + '><span><strong>Day ' + it.day + ':</strong> ' + esc(it.course) + ' — ' + esc(it.label) + '</span></label></li>';
          }).join("") + '</ul>';
        }
        planHost.innerHTML =
          '<div class="row-wrap" style="margin-bottom:12px">' +
            '<button type="button" id="genPlan7Btn" class="btn btn--sm btn--primary">Generate 7-Day Plan</button>' +
            '<button type="button" id="genPlan14Btn" class="btn btn--sm btn--secondary">Generate 14-Day Plan</button>' +
          '</div>' +
          '<div id="planListHost">' + renderPlanItems() + '</div>';

        function buildPlan(days) {
          const tasks = [];
          courses.forEach(function (c) {
            const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
            for (let u = 1; u <= count; u++) {
              if (!window.CS.isUnitComplete(c.code, u)) {
                tasks.push({ course: c.code, label: "Unit " + u + " notes & MCQ quiz", done: false });
              }
            }
          });
          if (!tasks.length) tasks.push({ course: "ALL", label: "Full-Syllabus Revision Tests & Quick Glance", done: false });
          const items = tasks.map(function (t, i) {
            return { day: (i % days) + 1, course: t.course, label: t.label, done: false };
          }).sort(function (a, b) { return a.day - b.day; });
          const pr = window.CS.getProgress();
          pr.studyPlan = { days: days, created: new Date().toISOString(), items: items };
          window.CS.saveProgress(pr);
          renderProgress();
          window.CS.toast("Generated " + days + "-day study plan");
        }
        document.getElementById("genPlan7Btn").addEventListener("click", function () { buildPlan(7); });
        document.getElementById("genPlan14Btn").addEventListener("click", function () { buildPlan(14); });
        planHost.querySelectorAll(".plan-chk").forEach(function (chk) {
          chk.addEventListener("change", function () {
            const pr = window.CS.getProgress();
            const i = Number(chk.getAttribute("data-plan-idx"));
            if (pr.studyPlan.items[i]) pr.studyPlan.items[i].done = chk.checked;
            window.CS.saveProgress(pr);
          });
        });
      }

      const bmHost = document.getElementById("progBookmarks");
      if (bmHost) {
        const bms = Object.keys(p.bookmarks || {});
        const flags = Object.values(p.flaggedMcqs || {});
        bmHost.innerHTML =
          '<div class="stack">' +
            '<div><strong>Starred Items (' + bms.length + '):</strong> ' + (bms.length ? bms.map(function (b) { return '<span class="badge badge--accent mono" style="margin:2px">' + esc(b) + '</span>'; }).join("") : '<span class="muted">None yet</span>') + '</div>' +
            '<div><strong>Flagged MCQs (' + flags.length + '):</strong> ' + (flags.length ? flags.map(function (f) { return '<span class="badge badge--warn mono" style="margin:2px">' + esc(f.id) + '</span>'; }).join("") : '<span class="muted">None flagged</span>') +
            (flags.length ? ' <button type="button" id="exportFlagsBtn" class="btn btn--sm btn--secondary">Export Flagged JSON</button>' : '') + '</div>' +
          '</div>';
        const efBtn = document.getElementById("exportFlagsBtn");
        if (efBtn) {
          efBtn.addEventListener("click", function () {
            const blob = new Blob([JSON.stringify(flags, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "chaitanya-saraswati-flagged-mcqs.json";
            a.click();
            URL.revokeObjectURL(url);
          });
        }
      }

      const syncInput = document.getElementById("syncCodeDisplay");
      if (syncInput) syncInput.value = window.CS.encodeSyncCode();

      const goalInp = document.getElementById("dailyGoalInput");
      if (goalInp) goalInp.value = String((p.streak && p.streak.dailyGoal) || 2);

      const weakCounts = {};
      p.quizAttempts.forEach(function (a) {
        (a.wrongTopics || []).forEach(function (t) {
          const k = a.course + " · Unit " + a.unit + " · " + t;
          weakCounts[k] = (weakCounts[k] || 0) + 1;
        });
      });
      p.revisionAttempts.forEach(function (a) {
        (a.weakTopics || []).forEach(function (t) {
          const k = a.course + " · " + t;
          weakCounts[k] = (weakCounts[k] || 0) + 1;
        });
      });
      const weakKeys = Object.keys(weakCounts).sort(function (a, b) { return weakCounts[b] - weakCounts[a]; }).slice(0, 12);
      document.getElementById("progWeak").innerHTML = weakKeys.length
        ? '<ul class="concept-list">' + weakKeys.map(function (k) { return '<li><strong>' + esc(k) + '</strong> (' + weakCounts[k] + ' missed)</li>'; }).join("") + '</ul>'
        : '<p class="muted">No weak topics recorded yet. Take an MCQ quiz or Revision Test in any subject.</p>';

      const historyEl = document.getElementById("progHistory");
      const combined = p.quizAttempts.map(function (a) {
        return { kind: (a.unit ? "Unit " + a.unit : "Custom") + " Quiz", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
      }).concat(p.revisionAttempts.map(function (a) {
        return { kind: "Revision Test", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
      })).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 20);

      historyEl.innerHTML = combined.length
        ? '<div class="table-wrap"><table><caption>Recent Quiz &amp; Revision Attempts</caption><thead><tr><th scope="col">Course</th><th scope="col">Activity</th><th scope="col">Score</th><th scope="col">Time</th><th scope="col">Date</th></tr></thead><tbody>' +
          combined.map(function (r) {
            return '<tr><td class="mono">' + esc(r.course) + '</td><td>' + esc(r.kind) + '</td><td class="mono">' + esc(r.score) + '</td><td class="mono">' + esc(r.time) + '</td><td class="muted">' + esc(r.date.slice(0, 10)) + '</td></tr>';
          }).join("") + '</tbody></table></div>'
        : '<p class="muted">No attempts recorded yet.</p>';
    }

    document.getElementById("exportProgBtn").addEventListener("click", function () {
      const p = window.CS.getProgress();
      p.lastBackupAt = new Date().toISOString();
      window.CS.saveProgress(p);
      const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chaitanya-saraswati-progress.json";
      a.click();
      URL.revokeObjectURL(url);
      window.CS.toast("Exported progress & notes JSON");
    });

    const impInput = document.getElementById("importProgInput");
    if (impInput) {
      impInput.addEventListener("change", function () {
        const file = impInput.files && impInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const parsed = JSON.parse(String(reader.result || ""));
            if (!parsed || typeof parsed !== "object" || (!parsed.completedUnits && !parsed.quizAttempts)) {
              window.CS.toast("Invalid progress JSON schema");
              return;
            }
            const modeSel = document.getElementById("importModeSel");
            const mode = modeSel ? modeSel.value : "merge";
            if (mode === "replace") {
              window.CS.saveProgress(parsed);
            } else {
              const cur = window.CS.getProgress();
              Object.assign(cur.completedUnits, parsed.completedUnits || {});
              Object.assign(cur.notes, parsed.notes || {});
              Object.assign(cur.bookmarks, parsed.bookmarks || {});
              cur.quizAttempts = (parsed.quizAttempts || []).concat(cur.quizAttempts).slice(0, 120);
              cur.revisionAttempts = (parsed.revisionAttempts || []).concat(cur.revisionAttempts).slice(0, 60);
              window.CS.saveProgress(cur);
            }
            renderProgress();
            window.CS.toast("Progress imported (" + mode + ")");
          } catch (e) {
            window.CS.toast("Malformed JSON file rejected");
          }
        };
        reader.readAsText(file);
      });
    }

    const applySyncBtn = document.getElementById("applySyncCodeBtn");
    if (applySyncBtn) {
      applySyncBtn.addEventListener("click", function () {
        const val = document.getElementById("syncCodeInput").value;
        const slots = window.CS.decodeSyncCode(val);
        if (!slots) {
          window.CS.toast("Invalid sync code format (expected CS1-...)");
          return;
        }
        const pr = window.CS.getProgress();
        slots.forEach(function (k) {
          if (!pr.completedUnits[k]) pr.completedUnits[k] = new Date().toISOString();
        });
        window.CS.saveProgress(pr);
        renderProgress();
        window.CS.toast("Restored " + slots.length + " unit completions from sync code");
      });
    }

    const copySyncBtn = document.getElementById("copySyncCodeBtn");
    if (copySyncBtn) {
      copySyncBtn.addEventListener("click", function () {
        window.CS.copyText(document.getElementById("syncCodeDisplay").value, "Sync code");
      });
    }

    const saveGoalBtn = document.getElementById("saveGoalBtn");
    if (saveGoalBtn) {
      saveGoalBtn.addEventListener("click", function () {
        const g = Math.max(1, Math.min(20, Number(document.getElementById("dailyGoalInput").value) || 2));
        const pr = window.CS.getProgress();
        pr.streak.dailyGoal = g;
        window.CS.saveProgress(pr);
        renderProgress();
        window.CS.toast("Daily goal updated to " + g);
      });
    }

    document.getElementById("resetProgBtn").addEventListener("click", function () {
      if (confirm("Reset all saved unit completions and quiz scores in this browser?")) {
        localStorage.removeItem(window.CS.STORAGE_KEY);
        renderProgress();
      }
    });

    window.addEventListener("cs:storage-sync", renderProgress);
    const goalInpEl = document.getElementById("dailyGoalInput");
    const backupCard = goalInpEl ? goalInpEl.closest(".card") : null;
    if (backupCard && !document.getElementById("offlineCacheHost")) {
      const offDiv = document.createElement("div");
      offDiv.id = "offlineCacheHost";
      offDiv.className = "row-wrap";
      offDiv.style.borderTop = "1px solid var(--line)";
      offDiv.style.paddingTop = "10px";
      offDiv.style.justifyContent = "space-between";
      backupCard.appendChild(offDiv);
    }
    function renderOfflineCacheBox() {
      const box = document.getElementById("offlineCacheHost");
      if (!box || !window.CS_OFFLINE) return;
      const sum = window.CS_OFFLINE.getOfflineSummary();
      const mb = (sum.bytes / 1048576).toFixed(1);
      box.innerHTML =
        '<span class="muted" style="font-size:0.875rem"><strong>Offline Course Packs:</strong> ' + (sum.courses.length ? (sum.courses.length + " course(s), " + sum.files + " files · " + mb + " MB") : "None saved yet") + '</span>' +
        '<button type="button" id="clearOfflinePacksBtn" class="btn btn--sm btn--secondary"' + (sum.courses.length ? "" : " disabled") + '>Clear Cached PDFs</button>';
      document.getElementById("clearOfflinePacksBtn").addEventListener("click", function () {
        window.CS_OFFLINE.clearOfflinePacks().then(function () {
          renderOfflineCacheBox();
          window.CS.toast("Cleared cached offline course PDFs");
        });
      });
    }
    renderOfflineCacheBox();

    function renderMarksAndAttendance() {
      const maHost = document.getElementById("marksAttHost");
      if (!maHost) return;
      const courses = data.courses.courses;
      let selCode = courses[0].code;
      let cieVal = 30;
      let clsHeld = 40;
      let clsAttended = 32;

      function drawMA() {
        const c = courses.find(function (x) { return x.code === selCode; }) || courses[0];
        const maxCie = c.cie || (c.type === "Practical" ? 50 : 40);
        const maxSee = c.see || (c.type === "Practical" ? 50 : 60);
        const curCie = Math.max(0, Math.min(maxCie, Number(cieVal) || 0));
        const targets = [
          { grade: "S (Outstanding · GP 10)", minTotal: 90 },
          { grade: "A (Excellent · GP 9)", minTotal: 80 },
          { grade: "B (Very Good · GP 8)", minTotal: 70 },
          { grade: "C (Good · GP 7)", minTotal: 60 },
          { grade: "D (Average · GP 6)", minTotal: 50 },
          { grade: "P (Pass · GP 4)", minTotal: 40 }
        ];
        const minSeePass = Math.ceil(maxSee * 0.35);

        const held = Math.max(1, Number(clsHeld) || 1);
        const att = Math.max(0, Math.min(held, Number(clsAttended) || 0));
        const attPct = (att / held) * 100;
        let attHtml = "";
        if (attPct >= 75) {
          const safeBunk = Math.max(0, Math.floor(att / 0.75 - held));
          attHtml = '<div class="callout callout--ok"><strong>Safe Zone: ' + attPct.toFixed(1) + '% Attendance</strong><br>You can safely miss up to <strong>' + safeBunk + ' consecutive class(es)</strong> and stay &ge; 75%.</div>';
        } else {
          const need75 = Math.max(0, Math.ceil((0.75 * held - att) / 0.25));
          const need65 = attPct >= 65 ? 0 : Math.max(0, Math.ceil((0.65 * held - att) / 0.35));
          attHtml = '<div class="callout ' + (attPct >= 65 ? "callout--warn" : "callout--err") + '"><strong>' + attPct.toFixed(1) + '% Attendance (Below 75%)</strong><br>' +
            'Attend <strong>' + need75 + ' consecutive class(es)</strong> with zero misses to reach 75%.' +
            (need65 > 0 ? '<br>Need <strong>' + need65 + ' class(es)</strong> to cross the 65% medical condonation line.' : '<br>Above 65% condonation threshold.') +
          '</div>';
        }

        maHost.innerHTML =
          '<div class="grid-2">' +
            '<div class="stack">' +
              '<h3>R26 Grade Target Calculator (' + esc(c.code) + ': ' + maxCie + ' CIE + ' + maxSee + ' SEE)</h3>' +
              '<div class="grid-2">' +
                '<div><label for="maCourseSel" class="muted" style="font-size:0.8125rem">Course</label>' +
                  '<select id="maCourseSel" class="select-input" style="width:100%">' +
                    courses.map(function (x) { return '<option value="' + esc(x.code) + '"' + (x.code === selCode ? " selected" : "") + '>' + esc(x.code) + ' (' + x.cie + '+' + x.see + ')</option>'; }).join("") +
                  '</select></div>' +
                '<div><label for="maCieInput" class="muted" style="font-size:0.8125rem">Current CIE Marks (0–' + maxCie + ')</label>' +
                  '<input id="maCieInput" type="number" min="0" max="' + maxCie + '" value="' + curCie + '" class="text-input mono"></div>' +
              '</div>' +
              '<div class="table-wrap"><table><caption>SEE Marks Required Out of ' + maxSee + '</caption><thead><tr><th scope="col">Target Grade</th><th scope="col" class="num">Min Total</th><th scope="col" class="num">Needed in SEE</th></tr></thead><tbody>' +
                targets.map(function (t) {
                  const req = Math.max(t.minTotal === 40 ? minSeePass : 0, t.minTotal - curCie);
                  const txt = req > maxSee ? ("Max Possible (" + (curCie + maxSee) + ")") : (req <= 0 ? "Secured" : (req + " / " + maxSee));
                  return '<tr><td>' + esc(t.grade) + '</td><td class="num">' + t.minTotal + '</td><td class="num">' + esc(txt) + '</td></tr>';
                }).join("") +
              '</tbody></table></div>' +
            '</div>' +
            '<div class="stack">' +
              '<h3>75% Attendance Safe-Zone Calculator</h3>' +
              '<div class="grid-2">' +
                '<div><label for="attHeldInp" class="muted" style="font-size:0.8125rem">Classes Held</label>' +
                  '<input id="attHeldInp" type="number" min="1" max="500" value="' + held + '" class="text-input mono"></div>' +
                '<div><label for="attAttInp" class="muted" style="font-size:0.8125rem">Classes Attended</label>' +
                  '<input id="attAttInp" type="number" min="0" max="' + held + '" value="' + att + '" class="text-input mono"></div>' +
              '</div>' +
              attHtml +
            '</div>' +
          '</div>';

        document.getElementById("maCourseSel").addEventListener("change", function (e) { selCode = e.target.value; drawMA(); });
        document.getElementById("maCieInput").addEventListener("input", function (e) { cieVal = e.target.value; drawMA(); });
        document.getElementById("attHeldInp").addEventListener("input", function (e) { clsHeld = e.target.value; drawMA(); });
        document.getElementById("attAttInp").addEventListener("input", function (e) { clsAttended = e.target.value; drawMA(); });
      }
      drawMA();
    }

    function renderMistakeVault() {
      const vHost = document.getElementById("mistakeVaultHost");
      if (!vHost) return;
      let tagFilter = "all";
      let intervalChoice = 3;
      let retestIdx = -1;

      function drawVault() {
        const pr = window.CS.getProgress();
        const items = Object.values(pr.mistakeVault || {});
        const now = Date.now();
        const filtered = items.filter(function (it) { return tagFilter === "all" || it.tag === tagFilter; });
        const dueItems = filtered.filter(function (it) { return (it.nextDueTs || 0) <= now; });

        if (!items.length) {
          vHost.innerHTML = '<div class="callout">Your Mistake Vault is empty. Any missed question from MCQ Quizzes, Revision Tests, or Daily 5 automatically lands here with 1d/3d/7d spaced re-testing.</div>';
          return;
        }

        if (retestIdx >= 0 && retestIdx < filtered.length) {
          const cur = filtered[retestIdx];
          vHost.innerHTML =
            '<div class="stack">' +
              '<div class="row-wrap" style="justify-content:space-between">' +
                '<span class="badge badge--accent mono">Vault Re-Test ' + (retestIdx + 1) + '/' + filtered.length + ' · Streak ' + (cur.streak || 0) + '/2 to Graduate</span>' +
                '<button type="button" id="mvExitRetestBtn" class="btn btn--sm btn--secondary">Back to Vault List</button>' +
              '</div>' +
              '<div class="quiz-card" style="margin-bottom:0">' +
                '<div class="mono muted" style="font-size:0.8125rem;margin-bottom:6px">' + esc(cur.course) + ' · U' + esc(cur.unit) + ' · Tag: ' + esc(cur.tag) + '</div>' +
                '<p style="font-weight:600">' + window.CS.formatMath(cur.question, cur.course) + '</p>' +
                '<div class="quiz-options">' +
                  (cur.options || []).map(function (opt, oi) {
                    return '<label class="quiz-opt"><input type="radio" name="mv_ans" value="' + oi + '"><span>' + window.CS.formatMath(opt, cur.course) + '</span></label>';
                  }).join("") +
                '</div>' +
                '<div class="row-wrap" style="margin-top:12px">' +
                  '<button type="button" id="mvSubmitRetestBtn" class="btn btn--sm btn--primary">Check Answer</button>' +
                '</div>' +
                '<div id="mvRetestFeedback" class="quiz-exp" hidden></div>' +
              '</div>' +
            '</div>';
          document.getElementById("mvExitRetestBtn").addEventListener("click", function () { retestIdx = -1; drawVault(); });
          document.getElementById("mvSubmitRetestBtn").addEventListener("click", function () {
            const sel = vHost.querySelector('input[name="mv_ans"]:checked');
            if (!sel) return;
            const correct = Number(sel.value) === Number(cur.answer);
            const res = window.CS.reviewMistake(cur.id, correct, intervalChoice);
            const fb = document.getElementById("mvRetestFeedback");
            fb.hidden = false;
            fb.innerHTML = correct
              ? ('<strong style="color:var(--ok)">' + (res.graduated ? "2x Correct — Graduated from Vault!" : "Correct (Streak 1/2)! Rescheduled.") + '</strong> ' + window.CS.formatMath(cur.explanation, cur.course))
              : ('<strong style="color:var(--err)">Missed again — reset to 1-day interval.</strong> ' + window.CS.formatMath(cur.explanation, cur.course));
            setTimeout(function () {
              if (res.graduated || retestIdx + 1 >= filtered.length) retestIdx = -1;
              else retestIdx++;
              drawVault();
            }, 900);
          });
          return;
        }

        vHost.innerHTML =
          '<div class="filter-bar" style="justify-content:space-between;margin-bottom:12px">' +
            '<div class="row-wrap">' +
              '<select id="mvTagFilter" class="select-input" aria-label="Filter mistake vault by tag">' +
                '<option value="all"' + (tagFilter === "all" ? " selected" : "") + '>All Tags (' + items.length + ')</option>' +
                '<option value="Formula"' + (tagFilter === "Formula" ? " selected" : "") + '>Formula</option>' +
                '<option value="Concept"' + (tagFilter === "Concept" ? " selected" : "") + '>Concept</option>' +
                '<option value="Silly Mistake"' + (tagFilter === "Silly Mistake" ? " selected" : "") + '>Silly Mistake</option>' +
              '</select>' +
              '<select id="mvScheduleSel" class="select-input" aria-label="Re-test interval on pass">' +
                '<option value="1"' + (intervalChoice === 1 ? " selected" : "") + '>Next Re-Test: 1-Day</option>' +
                '<option value="3"' + (intervalChoice === 3 ? " selected" : "") + '>Next Re-Test: 3-Day</option>' +
                '<option value="7"' + (intervalChoice === 7 ? " selected" : "") + '>Next Re-Test: 7-Day</option>' +
              '</select>' +
            '</div>' +
            '<button type="button" id="mvStartRetestBtn" class="btn btn--sm btn--primary"' + (filtered.length ? "" : " disabled") + '>Start Re-Test (' + dueItems.length + ' due / ' + filtered.length + ' total)</button>' +
          '</div>' +
          '<div class="stack">' +
            filtered.slice(0, 12).map(function (it) {
              const dueInDays = Math.max(0, Math.ceil(((it.nextDueTs || now) - now) / 86400000));
              return '<div class="glance-box">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px">' +
                  '<div class="row-wrap"><span class="mono badge badge--accent">' + esc(it.course) + ' U' + esc(it.unit) + '</span><span class="badge badge--warn">Streak ' + (it.streak || 0) + '/2</span><span class="badge badge--neutral">' + (dueInDays === 0 ? "Due Now" : ("Due in " + dueInDays + "d")) + '</span></div>' +
                  '<select class="select-input mv-item-tag" data-mv-id="' + esc(it.id) + '" aria-label="Tag mistake">' +
                    ["Concept", "Formula", "Silly Mistake"].map(function (t) { return '<option value="' + t + '"' + (it.tag === t ? " selected" : "") + '>' + t + '</option>'; }).join("") +
                  '</select>' +
                '</div>' +
                '<p style="font-weight:500">' + window.CS.formatMath(it.question, it.course) + '</p>' +
              '</div>';
            }).join("") +
          '</div>';

        document.getElementById("mvTagFilter").addEventListener("change", function (e) { tagFilter = e.target.value; drawVault(); });
        document.getElementById("mvScheduleSel").addEventListener("change", function (e) { intervalChoice = Number(e.target.value); });
        document.getElementById("mvStartRetestBtn").addEventListener("click", function () { retestIdx = 0; drawVault(); });
        vHost.querySelectorAll(".mv-item-tag").forEach(function (sel) {
          sel.addEventListener("change", function () {
            window.CS.tagMistake(sel.getAttribute("data-mv-id"), sel.value);
            window.CS.toast("Updated mistake tag");
          });
        });
      }
      drawVault();
    }

    renderMarksAndAttendance();
    renderMistakeVault();
    renderProgress();
  }

  function renderAboutPage(esc) {
    const statusHost = document.getElementById("featureStatusHost");
    if (statusHost && window.CSFeatures) {
      const feats = window.CSFeatures.list();
      const fails = window.CSFeatures.failures();
      const errs = window.CSDiagnostics && window.CSDiagnostics.getErrors ? window.CSDiagnostics.getErrors() : [];
      statusHost.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
            '<h3>Feature Status &amp; Runtime Diagnostics</h3>' +
            '<span class="badge ' + (fails.length === 0 ? "badge--ok" : "badge--warn") + ' mono">' + feats.length + ' modules · ' + fails.length + ' mount failures · ' + errs.length + ' diagnostics</span>' +
          '</div>' +
          (feats.length ? '<div class="table-wrap"><table><caption>Registered Client Feature Modules</caption><thead><tr><th scope="col">Module</th><th scope="col">Pages</th><th scope="col">Status</th></tr></thead><tbody>' +
            feats.map(function (f) {
              const stCls = f.failure ? "badge--err" : (f.mounted ? "badge--ok" : "badge--neutral");
              const stLbl = f.failure ? "Failed" : (f.mounted ? "Active" : "Standby");
              return '<tr><th scope="row">' + esc(f.title) + ' <span class="mono muted" style="font-size:0.8125rem">(' + esc(f.id) + ')</span></th><td class="mono">' + esc(f.pages.join(", ")) + '</td><td><span class="badge ' + stCls + '">' + stLbl + '</span></td></tr>';
            }).join("") +
          '</tbody></table></div>' : '<p class="muted">Modules initialize dynamically per visited route.</p>') +
        '</div>';
    }

    const host = document.getElementById("sourceGapTracker");
    if (!host) return;
    if (!document.getElementById("aboutInstallSlot")) {
      const installDiv = document.createElement("div");
      installDiv.id = "aboutInstallSlot";
      installDiv.setAttribute("data-install-slot", "about");
      installDiv.hidden = true;
      host.parentNode.insertBefore(installDiv, host);
      if (window.CS && window.CS.renderInstallContainers) window.CS.renderInstallContainers();
    }
    const gaps = [
      { course: "26MTC01", item: "Units IV & V (Numerical Methods, Interpolation): Partial coverage — [Source needed] for official R26 PYQs & lecture notes", status: "Partial" },
      { course: "26PYC01", item: "Unit V (Quantum Computing): Partial coverage — [Source needed] for official R26 PYQs", status: "Partial" },
      { course: "26ECC40", item: "Units II & III dedicated slides + all R26 PYQs — [Source needed] (brand-new R26 course)", status: "Missing PYQs" },
      { course: "26ECC41", item: "Standalone R26 lab manual PDF — [Source needed] (note duplicate Exp #11 numbering in PDF p. 39)", status: "Partial" },
      { course: "26PYC02", item: "Online resource URLs listed by name only in R26 PDF p. 32 (PhET / NPTEL)", status: "Audit Note" },
      { course: "26EGC01", item: "Unit V reading task misnumbered as Reading Task IV in R26 PDF p. 28", status: "Audit Note" },
      { course: "26MEC02", item: "PSO1–PSO3 columns left blank in CO–PO matrix on R26 PDF p. 37", status: "Audit Note" }
    ];
    host.innerHTML =
      '<div class="card">' +
        '<h3>Syllabus Source-Gap Tracker (<code>docs/analysis_report.md</code>)</h3>' +
        '<div class="table-wrap"><table><caption>R26 Syllabus Gaps &amp; Source Audit Items</caption><thead><tr><th scope="col">Course</th><th scope="col">Gap / Audit Finding</th><th scope="col">Status</th></tr></thead><tbody>' +
          gaps.map(function (g) {
            return '<tr><th scope="row"><a class="mono" href="' + esc(g.course) + '.html">' + esc(g.course) + '</a></th><td>' + esc(g.item) + '</td><td><span class="badge badge--warn">' + esc(g.status) + '</span></td></tr>';
          }).join("") +
        '</tbody></table></div>' +
      '</div>';
  }

  function renderStudioPage(data, esc) {
    const allMcqs = [];
    Object.keys(data.mcq || {}).forEach(function (c) {
      (data.mcq[c].questions || []).forEach(function (q) { allMcqs.push(q); });
    });

    const qCourseSel = document.getElementById("stCourse");
    if (qCourseSel) {
      qCourseSel.innerHTML = data.courses.courses.map(function (c) {
        return '<option value="' + esc(c.code) + '">' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
      }).join("");
    }

    const genBtn = document.getElementById("stGenerateBtn");
    if (genBtn) {
      genBtn.addEventListener("click", function () {
        const course = qCourseSel.value;
        const unit = Number(document.getElementById("stUnit").value);
        const id = document.getElementById("stId").value.trim();
        const topic = document.getElementById("stTopic").value.trim();
        const diff = document.getElementById("stDiff").value;
        const question = document.getElementById("stQuestion").value.trim();
        const opts = [
          document.getElementById("stOpt0").value.trim(),
          document.getElementById("stOpt1").value.trim(),
          document.getElementById("stOpt2").value.trim(),
          document.getElementById("stOpt3").value.trim()
        ];
        const ans = Number(document.getElementById("stAns").value);
        const exp = document.getElementById("stExp").value.trim();
        const errBox = document.getElementById("stErrorBox");

        const errs = [];
        if (!id) errs.push("ID is required.");
        if (allMcqs.some(function (m) { return m.id === id; })) errs.push("Duplicate MCQ ID already exists: " + id);
        if (!question) errs.push("Question text is required.");
        if (opts.some(function (o) { return !o; })) errs.push("All 4 options must be non-empty.");
        if (new Set(opts).size !== 4) errs.push("All 4 options must be unique.");
        if (isNaN(ans) || ans < 0 || ans > 3) errs.push("Answer index must be 0–3.");
        if (!exp) errs.push("Explanation is required.");

        const nearDup = allMcqs.find(function (m) { return tokenOverlap(m.question, question) > 0.85; });
        if (nearDup) errs.push("Near-duplicate detected (>85% token overlap) with " + nearDup.id);

        if (errs.length) {
          errBox.className = "callout callout--err";
          errBox.innerHTML = errs.map(esc).join("<br>");
          return;
        }
        errBox.className = "callout callout--ok";
        errBox.textContent = "Valid MCQ JSON — zero schema or duplicate errors.";
        const obj = { id: id, unit: unit, topic: topic || "General", difficulty: diff, source: "custom", question: question, options: opts, answer: ans, explanation: exp };
        document.getElementById("stOutput").textContent = JSON.stringify(obj, null, 2);
      });
    }

    const csvBtn = document.getElementById("csvConvertBtn");
    if (csvBtn) {
      csvBtn.addEventListener("click", function () {
        const raw = document.getElementById("csvInput").value.trim();
        const out = document.getElementById("csvOutput");
        const status = document.getElementById("csvStatus");
        if (!raw) return;
        const lines = raw.split(/\r?\n/);
        const results = [];
        const errors = [];
        lines.forEach(function (line, i) {
          if (!line.trim()) return;
          if (i === 0 && /^id,/i.test(line)) return;
          const cols = line.split(",").map(function (c) { return c.trim(); });
          if (cols.length < 10) {
            errors.push("Line " + (i + 1) + ": expected 10 comma-separated columns, got " + cols.length);
            return;
          }
          const ans = Number(cols[8]);
          if (isNaN(ans) || ans < 0 || ans > 3 || !cols[9]) {
            errors.push("Line " + (i + 1) + ": invalid answer index (0-3) or empty explanation");
            return;
          }
          results.push({
            id: cols[0], unit: Number(cols[1]) || 1, topic: cols[2], difficulty: cols[3] || "Medium",
            source: "csv", question: cols[4], options: [cols[5], cols[6], cols[7], cols[7] === cols[8] ? "" : cols[8]],
            answer: ans, explanation: cols[9]
          });
        });
        if (lines.length && results.length) {
          results.length = 0;
          lines.forEach(function (line, i) {
            if (!line.trim() || (i === 0 && /^id,/i.test(line))) return;
            const cols = line.split(",").map(function (c) { return c.trim(); });
            if (cols.length < 11) {
              if (cols.length < 10) return;
              const ans = Number(cols[8]);
              results.push({ id: cols[0], unit: Number(cols[1]) || 1, topic: cols[2], difficulty: cols[3] || "Medium", source: "csv", question: cols[4], options: [cols[5], cols[6], cols[7], cols[7]], answer: ans, explanation: cols[9] });
              return;
            }
            const ans = Number(cols[9]);
            if (isNaN(ans) || ans < 0 || ans > 3 || !cols[10]) {
              errors.push("Line " + (i + 1) + ": invalid answer index (0-3) or empty explanation");
              return;
            }
            results.push({ id: cols[0], unit: Number(cols[1]) || 1, topic: cols[2], difficulty: cols[3] || "Medium", source: "csv", question: cols[4], options: [cols[5], cols[6], cols[7], cols[8]], answer: ans, explanation: cols[10] });
          });
        }
        if (errors.length) {
          status.className = "callout callout--err";
          status.innerHTML = errors.map(esc).join("<br>");
        } else {
          status.className = "callout callout--ok";
          status.textContent = "Converted " + results.length + " valid MCQ rows.";
        }
        out.textContent = JSON.stringify({ course: qCourseSel.value, questions: results }, null, 2);
      });
    }

    const brBtn = document.getElementById("branchValidateBtn");
    if (brBtn) {
      brBtn.addEventListener("click", function () {
        const raw = document.getElementById("branchJsonInput").value;
        const status = document.getElementById("branchValStatus");
        try {
          const parsed = JSON.parse(raw);
          if (!parsed.id || !parsed.name || !Array.isArray(parsed.courses)) {
            status.className = "callout callout--err";
            status.textContent = "Branch JSON must contain id, name, and courses array.";
            return;
          }
          const crSum = parsed.courses.reduce(function (s, c) { return s + (Number(c.credits) || 0); }, 0);
          status.className = "callout callout--ok";
          status.textContent = "Valid branch schema for " + parsed.id + " (" + parsed.courses.length + " courses, " + crSum + " credits).";
        } catch (e) {
          status.className = "callout callout--err";
          status.textContent = "Invalid JSON syntax: " + e.message;
        }
      });
    }

    const dupBtn = document.getElementById("runDupScanBtn");
    if (dupBtn) {
      dupBtn.addEventListener("click", function () {
        const dups = [];
        for (let i = 0; i < allMcqs.length; i++) {
          for (let j = i + 1; j < allMcqs.length; j++) {
            const ov = tokenOverlap(allMcqs[i].question, allMcqs[j].question);
            if (ov > 0.85) dups.push(allMcqs[i].id + " <-> " + allMcqs[j].id + " (" + Math.round(ov * 100) + "%)");
          }
        }
        const out = document.getElementById("dupScanOut");
        out.className = dups.length ? "callout callout--warn" : "callout callout--ok";
        out.innerHTML = dups.length ? dups.map(esc).join("<br>") : "Zero duplicate MCQs (>85% overlap) across all " + allMcqs.length + " questions.";
      });
    }
  }

  function formatSize(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(2) + " MB";
  }

  function renderMaterialsPage(data, esc) {
    const matData = data.materials;
    const listHost = document.getElementById("matListHost");
    const readerHost = document.getElementById("matReaderHost");
    const sumHost = document.getElementById("matSummaryHost");
    const subjSel = document.getElementById("matSubjectFilter");
    const unitSel = document.getElementById("matUnitFilter");
    const catSel = document.getElementById("matCatFilter");
    const fmtSel = document.getElementById("matFmtFilter");
    const readSel = document.getElementById("matReadFilter");
    const covHost = document.getElementById("matCoverageHost");
    const searchInp = document.getElementById("matSearchInput");
    const countLbl = document.getElementById("matCountLabel");
    if (!matData || !listHost) return;

    const all = matData.materials || [];
    const pdfCount = all.filter(function (m) { return m.format === "PDF"; }).length;
    const pptCount = all.filter(function (m) { return m.format === "PPTX" || m.format === "PPT"; }).length;
    const labCount = all.filter(function (m) { return m.unit === "Lab" || m.category === "Lab Material"; }).length;

    function drawSummaryAndCoverage() {
      const readCount = all.filter(function (m) { return window.CS.isMaterialRead(m.id); }).length;
      if (sumHost) {
        sumHost.innerHTML =
          '<div class="card"><div class="stat-val">' + all.length + '</div><div class="stat-label">Total Study Files (' + readCount + ' read)</div></div>' +
          '<div class="card"><div class="stat-val">' + pdfCount + '</div><div class="stat-label">PDF Documents</div></div>' +
          '<div class="card"><div class="stat-val">' + pptCount + '</div><div class="stat-label">PPT / PPTX Decks</div></div>' +
          '<div class="card"><div class="stat-val">' + labCount + '</div><div class="stat-label">Lab Manuals &amp; Records</div></div>';
      }
      if (covHost) {
        const byCourse = {};
        all.forEach(function (m) {
          if (!byCourse[m.course]) byCourse[m.course] = { total: 0, read: 0 };
          byCourse[m.course].total++;
          if (window.CS.isMaterialRead(m.id)) byCourse[m.course].read++;
        });
        covHost.innerHTML =
          '<details class="card"><summary style="cursor:pointer;font-weight:600">Unit &amp; Subject Study Material Coverage (' + readCount + '/' + all.length + ' Read)</summary>' +
            '<div class="grid-4" style="margin-top:12px">' +
              Object.keys(byCourse).sort().map(function (c) {
                const st = byCourse[c];
                const pct = st.total ? Math.round((st.read / st.total) * 100) : 0;
                return '<div class="glance-box"><div style="display:flex;justify-content:space-between;font-size:0.875rem;margin-bottom:4px"><strong class="mono">' + esc(c) + '</strong><span class="mono">' + st.read + '/' + st.total + '</span></div><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>';
              }).join("") +
            '</div>' +
          '</details>';
      }
    }
    drawSummaryAndCoverage();

    const courses = Array.from(new Set(all.map(function (m) { return m.course; }))).sort();
    const units = Array.from(new Set(all.map(function (m) { return m.unit; })));
    const cats = Array.from(new Set(all.map(function (m) { return m.category; }))).sort();
    const fmts = Array.from(new Set(all.map(function (m) { return m.format; }))).sort();

    subjSel.innerHTML = '<option value="all">All Subjects</option>' + courses.map(function (c) {
      const cObj = data.courses && data.courses.courses.find(function (x) { return x.code === c; });
      return '<option value="' + esc(c) + '">' + esc(c) + (cObj ? " — " + esc(cObj.title) : " — General / Schedules") + '</option>';
    }).join("");
    unitSel.innerHTML = '<option value="all">All Units &amp; Labs</option>' + units.map(function (u) {
      return '<option value="' + esc(u) + '">' + esc(u) + '</option>';
    }).join("");
    catSel.innerHTML = '<option value="all">All Categories</option>' + cats.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join("");
    fmtSel.innerHTML = '<option value="all">All Formats</option>' + fmts.map(function (f) {
      return '<option value="' + esc(f) + '">' + esc(f) + '</option>';
    }).join("");

    const params = new URLSearchParams(location.search);
    if (params.get("course")) subjSel.value = params.get("course");

    function openReader(item) {
      if (!readerHost || !item) return;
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
      readerHost.hidden = false;
      const isImg = item.previewFile && /\.(jpe?g|png|webp)$/i.test(item.previewFile);
      const viewer = !item.previewFile
        ? '<div class="callout callout--warn">Direct inline preview is not supported for <code>.' + esc(item.format.toLowerCase()) + '</code> CAD/spreadsheet files. Download the file directly below to open it locally.</div>'
        : (isImg
          ? '<img src="../' + esc(item.previewFile) + '" alt="' + esc(item.title) + '" style="max-width:100%;height:auto;border:1px solid var(--line);border-radius:var(--r-md)">'
          : '<iframe class="pyq-frame" style="height:640px" title="' + esc(item.title) + '" src="../' + esc(item.previewFile) + '"></iframe>');

      readerHost.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
            '<div>' +
              '<div class="row-wrap"><span class="mono badge badge--accent">' + esc(item.course) + '</span><span class="badge badge--neutral">' + esc(item.unit) + '</span><span class="badge badge--ok">' + esc(item.format) + ' · ' + formatSize(item.sizeBytes) + '</span></div>' +
              '<h2 style="margin-top:6px;font-size:1.3rem">' + esc(item.title) + '</h2>' +
              '<p class="muted" style="font-size:0.875rem">Topic: ' + esc(item.topic) + '</p>' +
            '</div>' +
            '<div class="row-wrap">' +
              (item.previewFile ? '<button type="button" id="openMobileCanvasReaderBtn" class="btn btn--sm btn--secondary">Night / Mobile Reader</button>' : '') +
              '<a class="btn btn--sm btn--primary" href="../' + esc(item.file) + '" download="' + esc(item.fileName) + '">Download Original (' + esc(item.format) + ')</a>' +
              (item.previewFile ? '<a class="btn btn--sm btn--secondary" href="../' + esc(item.previewFile) + '" target="_blank" rel="noopener">Open Full Tab</a>' : '') +
              '<button type="button" id="closeMatReaderBtn" class="btn btn--sm btn--secondary">Close Reader</button>' +
            '</div>' +
          '</div>' +
          viewer +
        '</div>';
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
      document.getElementById("closeMatReaderBtn").addEventListener("click", function () {
        readerHost.hidden = true;
        readerHost.innerHTML = "";
      });
      readerHost.scrollIntoView({ behavior: "smooth" });
    }

    function drawList() {
      const s = subjSel.value;
      const u = unitSel.value;
      const c = catSel.value;
      const f = fmtSel.value;
      const r = readSel ? readSel.value : "all";
      const q = (searchInp.value || "").trim().toLowerCase();

      const filtered = all.filter(function (m) {
        if (s !== "all" && m.course !== s) return false;
        if (u !== "all" && m.unit !== u) return false;
        if (c !== "all" && m.category !== c) return false;
        if (f !== "all" && m.format !== f) return false;
        const isRead = window.CS.isMaterialRead(m.id);
        if (r === "read" && !isRead) return false;
        if (r === "unread" && isRead) return false;
        if (q && (m.title + " " + m.topic + " " + m.unit + " " + m.course + " " + m.fileName).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });

      countLbl.textContent = filtered.length + " of " + all.length + " files shown";
      if (!filtered.length) {
        listHost.innerHTML = '<div class="callout callout--warn"><strong>No study materials match these filters.</strong></div>';
        return;
      }

      const byUnit = {};
      filtered.forEach(function (m) {
        const grpKey = m.course + " · " + m.unit;
        if (!byUnit[grpKey]) byUnit[grpKey] = [];
        byUnit[grpKey].push(m);
      });

      listHost.innerHTML = Object.keys(byUnit).map(function (grp) {
        const items = byUnit[grp].slice().sort(function (a, b) {
          const ga = a.category === "Study Guide" ? 0 : 1;
          const gb = b.category === "Study Guide" ? 0 : 1;
          return ga - gb;
        });
        return '<section class="stack">' +
          '<h2 style="font-size:1.25rem">' + esc(grp) + ' (' + items.length + ')</h2>' +
          '<div class="grid-3">' +
            items.map(function (m) {
              const isRead = window.CS.isMaterialRead(m.id);
              const viewLabel = m.format === "PDF" ? "View PDF" : "Read Online";
              return '<article class="card">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                  '<div class="row-wrap"><span class="mono badge badge--accent">' + esc(m.course) + '</span><span class="badge badge--neutral">' + esc(m.unit) + '</span></div>' +
                  '<span class="badge badge--neutral">' + esc(m.category) + ' · ' + esc(m.format) + '</span>' +
                '</div>' +
                '<h3 style="font-size:1.05rem">' + esc(m.title) + '</h3>' +
                '<p class="muted" style="font-size:0.875rem"><strong>Topic:</strong> ' + esc(m.topic) + '<br><strong>Size:</strong> ' + formatSize(m.sizeBytes) + '</p>' +
                '<div class="row-wrap" style="margin-top:auto">' +
                  (m.previewFile ? '<button type="button" class="btn btn--sm btn--primary" data-read-mat="' + esc(m.id) + '">' + viewLabel + '</button>' : '') +
                  '<a class="btn btn--sm btn--secondary" href="../' + esc(m.file) + '" download="' + esc(m.fileName) + '">Download</a>' +
                  '<button type="button" class="btn btn--sm ' + (isRead ? "btn--primary" : "btn--secondary") + '" data-mat-read-toggle="' + esc(m.id) + '" aria-pressed="' + (isRead ? "true" : "false") + '">' + (isRead ? "Read" : "Mark Read") + '</button>' +
                '</div>' +
              '</article>';
            }).join("") +
          '</div>' +
        '</section>';
      }).join("");

      listHost.querySelectorAll("[data-read-mat]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const id = btn.getAttribute("data-read-mat");
          const item = all.find(function (x) { return x.id === id; });
          if (item) openReader(item);
        });
      });
      listHost.querySelectorAll("[data-mat-read-toggle]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          window.CS.toggleMaterialRead(btn.getAttribute("data-mat-read-toggle"));
          drawSummaryAndCoverage();
          drawList();
        });
      });
    }

    [subjSel, unitSel, catSel, fmtSel, readSel].forEach(function (el) { if (el) el.addEventListener("change", drawList); });
    let timer = null;
    searchInp.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(drawList, 120);
    });
    document.getElementById("matResetBtn").addEventListener("click", function () {
      subjSel.value = "all";
      unitSel.value = "all";
      catSel.value = "all";
      fmtSel.value = "all";
      if (readSel) readSel.value = "all";
      searchInp.value = "";
      drawList();
    });

    drawList();
    window.addEventListener("cs:material-read-changed", function () {
      drawSummaryAndCoverage();
      drawList();
    });
    const resetBtn = document.getElementById("matResetBtn");
    if (resetBtn && resetBtn.parentNode && !document.getElementById("matSaveOfflineBtn")) {
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.id = "matSaveOfflineBtn";
      saveBtn.className = "btn btn--sm btn--primary";
      saveBtn.textContent = "Save Selected Course Offline";
      saveBtn.hidden = subjSel.value === "all" || subjSel.value === "GENERAL";
      resetBtn.parentNode.insertBefore(saveBtn, resetBtn);
      subjSel.addEventListener("change", function () {
        saveBtn.hidden = subjSel.value === "all" || subjSel.value === "GENERAL";
      });
      saveBtn.addEventListener("click", function () {
        const cCode = subjSel.value;
        if (!window.CS_OFFLINE || cCode === "all" || cCode === "GENERAL") return;
        saveBtn.disabled = true;
        window.CS_OFFLINE.saveCoursePack(cCode, function (prog) {
          saveBtn.textContent = "Caching " + prog.done + "/" + prog.total + "...";
        }).then(function (res) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Saved Offline (" + res.files + " files)";
          window.CS.toast("Saved " + cCode + " for offline reading");
        }).catch(function () {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Selected Course Offline";
          window.CS.toast("Offline Cache Storage unavailable over file://");
        });
      });
    }
    const targetId = params.get("id");
    if (targetId) {
      const found = all.find(function (x) { return x.id === targetId; });
      if (found) openReader(found);
    }
  }

  function initGlobalPages() {
    window.CS.whenReady(function (data) {
      if (!data) return;
      const esc = window.CS.escapeHtml;
      const fmt = window.CS.formatMath;
      const page = document.body.getAttribute("data-page");
      if (window.CSFeatures) {
        window.CSFeatures.register({
          id: "quick-glance",
          title: "Quick Glance Exam Sheet & Print Filter",
          pages: ["quick-glance"],
          priority: 20,
          mount: function () { return !!document.getElementById("qgContainer"); }
        });
        window.CSFeatures.register({
          id: "pyq-viewer",
          title: "Previous Year Papers & Printable Samples",
          pages: ["pyq"],
          priority: 20,
          mount: function () { return !!document.getElementById("officialPyqGrid"); }
        });
        window.CSFeatures.register({
          id: "weekly-study-report",
          title: "Weekly Study Report Card & PNG Export",
          pages: ["progress"],
          priority: 20,
          mount: function () { return !!document.getElementById("weeklyReportHost"); }
        });
        window.CSFeatures.register({
          id: "mistake-vault",
          title: "Mistake Vault Spaced Repetition & SGPA Estimator",
          pages: ["progress"],
          priority: 21,
          mount: function () { return !!document.getElementById("mistakeVaultHost"); }
        });
        window.CSFeatures.register({
          id: "materials-library",
          title: "Study Materials Library & Offline Packs",
          pages: ["materials"],
          priority: 20,
          mount: function () { return !!document.getElementById("matSubjectFilter"); }
        });
        window.CSFeatures.register({
          id: "content-studio",
          title: "Local Authoring Studio",
          pages: ["studio"],
          priority: 20,
          mount: function () { return !!document.getElementById("stGenerateBtn"); }
        });
        window.CSFeatures.register({
          id: "feature-status",
          title: "About & Feature Status Diagnostics",
          pages: ["about"],
          priority: 20,
          mount: function () { return !!document.getElementById("featureStatusHost"); }
        });
        if (typeof window.CSFeatures.mountAll === "function") {
          window.CSFeatures.mountAll({ page: page || "" });
        }
      }
      if (page === "quick-glance") renderQuickGlance(data, esc, fmt);
      else if (page === "pyq") renderPyqPage(data, esc, fmt);
      else if (page === "progress") renderProgressPage(data, esc);
      else if (page === "about") renderAboutPage(esc);
      else if (page === "studio") renderStudioPage(data, esc);
      else if (page === "materials") renderMaterialsPage(data, esc);
      if (window.CSFeatures && typeof window.CSFeatures.mountAll === "function") {
        window.CSFeatures.mountAll({ page: page || "", remount: false });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initGlobalPages);
})();
