(function () {
  const CHECK_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M5 8.2l2 2 4-4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CROSS_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function renderWorkedSteps(text, fmt) {
    const parts = String(text || "").split(/(?:\.\s+|\s*;\s*|\s*->\s*)/).filter(function (s) { return s.trim().length > 0; });
    if (parts.length <= 1) {
      return '<div class="callout"><strong>Worked Example:</strong> ' + fmt(text) + '</div>';
    }
    return '<div class="callout worked-stepper" data-step-idx="1">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<strong>Worked Example (Step-by-Step)</strong>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm btn--secondary step-next-btn">Next Step</button>' +
          '<button type="button" class="btn btn--sm btn--secondary step-all-btn">Show All</button>' +
        '</div>' +
      '</div>' +
      '<ol class="concept-list" style="margin-top:8px">' +
        parts.map(function (pt, idx) {
          return '<li class="worked-step"' + (idx > 0 ? ' hidden' : '') + '>' + fmt(pt) + '</li>';
        }).join("") +
      '</ol>' +
    '</div>';
  }

  function wireWorkedSteppers(container) {
    container.querySelectorAll(".worked-stepper").forEach(function (box) {
      const steps = Array.from(box.querySelectorAll(".worked-step"));
      let shown = 1;
      const nextBtn = box.querySelector(".step-next-btn");
      const allBtn = box.querySelector(".step-all-btn");
      if (nextBtn) {
        nextBtn.addEventListener("click", function () {
          if (shown < steps.length) {
            steps[shown].hidden = false;
            shown++;
          }
          if (shown >= steps.length) nextBtn.disabled = true;
        });
      }
      if (allBtn) {
        allBtn.addEventListener("click", function () {
          steps.forEach(function (s) { s.hidden = false; });
          shown = steps.length;
          if (nextBtn) nextBtn.disabled = true;
        });
      }
    });
  }

  function recordRecentVisit(course, tabName) {
    const p = window.CS.getProgress();
    const list = (p.recentHistory || []).filter(function (it) { return it.code !== course.code; });
    list.unshift({
      code: course.code,
      title: course.title,
      tab: tabName || "overview",
      href: "pages/" + course.code + ".html#" + (tabName || "overview"),
      ts: new Date().toISOString()
    });
    if (list.length > 5) list.length = 5;
    p.recentHistory = list;
    window.CS.saveProgress(p);
  }

  function saveResumeState(code, tabName, unitId, scrollY) {
    try {
      const payload = {
        course: code,
        tab: tabName || "overview",
        unitId: unitId || "",
        scrollY: Math.max(0, Math.round(scrollY || 0)),
        ts: Date.now()
      };
      localStorage.setItem("cs_resume_reading_v1", JSON.stringify(payload));
      localStorage.setItem("cs_resume_reading_" + code, JSON.stringify(payload));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:resume-reading", e);
    }
  }

  function getResumeState(code) {
    try {
      const raw = localStorage.getItem("cs_resume_reading_" + code);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function initSubject() {
    window.CS.whenReady(function (data) {
      if (!data || !data.courses) return;
      const code = document.body.getAttribute("data-course");
      if (!code) return;
      const esc = window.CS.escapeHtml;
      const fmt = function (s) { return window.CS.formatMath(s, code); };
      const allCourses = data.courses.courses;
      const cIdx = allCourses.findIndex(function (c) { return c.code === code; });
      const course = allCourses[cIdx];
      const unitData = data.units[code];
      const mcqData = data.mcq[code];
      const revData = data.revision[code];
      if (!course || !unitData) return;

      document.title = course.code + " " + course.title + " — Chaitanya Saraswati";

      const headerEl = document.getElementById("subjectHeader");
      if (headerEl) {
        const hrs = course.type === "Theory" ? (course.L + "L Hours/Week") : ((course.P || course.D) + (course.D ? "D" : "P") + " Hours/Week");
        const ready = window.CS.getCourseReadiness(code);
        const prof = window.CS.getProgress().studentProfile || { name: "", roll: "" };
        const switchOpts = allCourses.map(function (c) {
          return '<option value="' + esc(c.code) + '"' + (c.code === code ? " selected" : "") + '>' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
        }).join("");

        headerEl.innerHTML =
          (prof.name || prof.roll ? '<div class="print-only callout" style="margin-bottom:12px"><strong>Student:</strong> ' + esc(prof.name || "—") + ' · <strong>Roll No:</strong> ' + esc(prof.roll || "—") + '</div>' : '') +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:16px">' +
            '<div>' +
              '<div class="eyebrow"><span class="mono">' + esc(course.code) + '</span> · ' + esc(course.type) + ' · R26 Semester-1</div>' +
              '<h1>' + esc(course.title) + '</h1>' +
            '</div>' +
            '<div class="no-print subject-switch-wrap" style="min-width:min(240px,100%);width:100%;max-width:340px">' +
              '<label for="courseQuickSwitch" class="muted" style="display:block;font-size:0.8125rem;margin-bottom:4px">Switch Course (keeps tab)</label>' +
              '<select id="courseQuickSwitch" class="select-input" style="width:100%">' + switchOpts + '</select>' +
            '</div>' +
          '</div>' +
          '<div class="meta-row" style="margin-top:12px">' +
            '<span class="badge badge--accent mono">' + esc(course.credits) + ' Credits</span>' +
            '<span class="badge badge--neutral">' + esc(hrs) + '</span>' +
            '<span class="badge badge--neutral">CIE ' + esc(course.cie) + ' / SEE ' + esc(course.see) + '</span>' +
            '<span class="badge badge--neutral">SEE Duration: ' + esc(course.seeDuration) + '</span>' +
            '<span class="badge ' + (ready.score >= 70 ? "badge--ok" : "badge--warn") + '">Readiness: ' + ready.score + '/100</span>' +
          '</div>' +
          '<div class="row-wrap no-print" style="margin-top:10px;justify-content:space-between">' +
            '<p class="muted" style="font-size:0.875rem"><strong>Next recommended action:</strong> ' + esc(ready.nextAction) + '</p>' +
            '<button type="button" id="subjFocusBtn" class="btn btn--sm btn--secondary">Focus Mode</button>' +
          '</div>' +
          '<div id="resumeBannerHost" class="no-print" style="margin-top:10px"></div>' +
          (course.minExperiments ? '<div class="callout callout--ok" style="margin-top:14px"><strong>Requirement:</strong> ' + esc(course.minExperiments) + '</div>' : '') +
          (course.sourceNote ? '<div class="callout callout--warn" style="margin-top:12px"><strong>Source audit note:</strong> ' + esc(course.sourceNote) + '</div>' : '');

        const swSel = document.getElementById("courseQuickSwitch");
        if (swSel) {
          swSel.addEventListener("change", function () {
            const tab = (location.hash || "#overview").split("-")[0];
            location.href = swSel.value + ".html" + (tab || "#overview");
          });
        }
        const fBtn = document.getElementById("subjFocusBtn");
        if (fBtn && window.CS.toggleFocusMode) {
          const syncFBtn = function () {
            const active = document.documentElement.getAttribute("data-focus-mode") === "true";
            fBtn.textContent = active ? "Exit Focus Mode" : "Focus Mode";
            fBtn.setAttribute("aria-pressed", active ? "true" : "false");
          };
          syncFBtn();
          fBtn.addEventListener("click", function () {
            window.CS.toggleFocusMode();
            syncFBtn();
          });
        }
      }

      const overviewPanel = document.getElementById("panel-overview");
      function renderOverview() {
        if (!overviewPanel) return;
        const copoHead = '<tr><th scope="col">CO</th>' + course.copo.headers.map(function (h) { return '<th scope="col" class="num">' + esc(h) + '</th>'; }).join("") + '</tr>';
        const copoRows = course.copo.rows.map(function (r) {
          return '<tr><th scope="row" class="mono">' + esc(r.co) + '</th>' + r.vals.map(function (v) { return '<td class="num">' + esc(v === "" ? "—" : v) + '</td>'; }).join("") + '</tr>';
        }).join("");

        const p = window.CS.getProgress();
        const quizzes = p.quizAttempts.filter(function (a) { return a.course === code; });
        const coStats = course.outcomes.map(function (o, i) {
          const coLabel = "CO" + (i + 1);
          const unitMatch = quizzes.filter(function (q) {
            return unitData.isLab ? true : Number(q.unit) === (i + 1);
          });
          const avg = unitMatch.length ? Math.round(unitMatch.reduce(function (s, a) { return s + a.pct; }, 0) / unitMatch.length) : null;
          return { co: coLabel, desc: o, avg: avg };
        });

        overviewPanel.innerHTML =
          '<div class="stack-lg">' +
            '<div class="grid-2">' +
              '<div class="card"><h3>Course Objectives</h3><ol class="concept-list">' + course.objectives.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ol></div>' +
              '<div class="card"><h3>Course Outcomes</h3><ul class="concept-list">' + course.outcomes.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ul></div>' +
            '</div>' +
            '<div class="card"><h3>Prerequisite</h3><p class="muted">' + esc(course.prerequisite) + '</p></div>' +
            '<div class="stack">' +
              '<h3>CO–PO–PSO Articulation Matrix</h3>' +
              '<p class="muted" style="font-size:0.875rem">Correlation levels: 1 — Slightly, 2 — Moderately, 3 — Substantially.</p>' +
              '<div class="table-wrap"><table><caption>' + esc(course.code) + ' CO–PO–PSO Articulation Matrix</caption><thead>' + copoHead + '</thead><tbody>' + copoRows + '</tbody></table></div>' +
            '</div>' +
            '<div class="card">' +
              '<h3>CO Attainment Self-Tracker</h3>' +
              '<div class="grid-3">' +
                coStats.map(function (st) {
                  const cls = st.avg === null ? "badge--neutral" : (st.avg >= 70 ? "badge--ok" : "badge--warn");
                  const txt = st.avg === null ? "No quiz data" : (st.avg + "% avg");
                  return '<div class="glance-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><strong class="mono">' + esc(st.co) + '</strong><span class="badge ' + cls + '">' + esc(txt) + '</span></div><p class="muted" style="font-size:0.875rem">' + esc(st.desc) + '</p></div>';
                }).join("") +
              '</div>' +
            '</div>' +
          '</div>';
      }
      renderOverview();

      const allMats = (data.materials && data.materials.materials) ? data.materials.materials : [];
      const CANON_UNITS = [
        "Unit I", "Unit I & II", "Units I–II", "Unit II", "Unit III", "Unit IV", "Unit V",
        "Module 1 (Curves & Points)", "Module 1 (Projections)",
        "Module 2 (Solids & Sections)", "Module 2 (Isometric)",
        "All Units", "Lab"
      ];

      function getMaterialsForUnit(unitNum) {
        const list = allMats.filter(function (m) {
          const isLabViewCross = code === "26ECC40" && unitNum === 5 && (m.fileName === "labview.pptx" || m.fileName === "labview_myrio_my_DAQ.pptx");
          if (isLabViewCross) return true;
          if (m.course !== code) return false;
          const u = m.unit || "";
          if (unitNum === 1) return u === "Unit I" || u === "Unit I & II" || u === "Units I–II" || u.indexOf("Module 1") === 0 || (unitData.isLab && u === "Lab");
          if (unitNum === 2) return u === "Unit II" || u === "Unit I & II" || u === "Units I–II" || u.indexOf("Module 2") === 0;
          if (unitNum === 3) return u === "Unit III";
          if (unitNum === 4) return u === "Unit IV";
          if (unitNum === 5) return u === "Unit V";
          return false;
        });
        list.sort(function (a, b) {
          const ga = a.category === "Study Guide" ? 0 : 1;
          const gb = b.category === "Study Guide" ? 0 : 1;
          return ga - gb;
        });
        return list;
      }

      function renderMaterialCardHtml(m, readAttr) {
        const mb = m.sizeBytes >= 1048576 ? (m.sizeBytes / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(m.sizeBytes / 1024)) + " KB";
        const isRead = window.CS.isMaterialRead(m.id);
        const viewLabel = m.format === "PDF" ? "View PDF" : "Read Online";
        return '<div class="glance-box">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">' +
            '<div class="row-wrap"><span class="badge badge--accent">' + esc(m.unit) + '</span><span class="badge badge--neutral">' + esc(m.category) + '</span></div>' +
            '<span class="badge badge--neutral mono">' + esc(m.format) + ' · ' + mb + '</span>' +
          '</div>' +
          '<strong>' + esc(m.title) + '</strong>' +
          '<p class="muted" style="font-size:0.875rem;margin-top:4px">' + esc(m.topic) + '</p>' +
          '<div class="row-wrap no-print" style="margin-top:10px">' +
            (m.previewFile ? '<button type="button" class="btn btn--sm btn--primary" ' + readAttr + '="' + esc(m.id) + '">' + viewLabel + '</button>' : '') +
            '<a class="btn btn--sm btn--secondary" href="../' + esc(m.file) + '" download="' + esc(m.fileName) + '">Download</a>' +
            '<button type="button" class="btn btn--sm ' + (isRead ? "btn--primary" : "btn--secondary") + '" data-toggle-mat-read="' + esc(m.id) + '" aria-pressed="' + (isRead ? "true" : "false") + '">' + (isRead ? "Read" : "Mark Read") + '</button>' +
          '</div>' +
        '</div>';
      }

      const unitsPanel = document.getElementById("panel-units");
      function renderUnits() {
        if (!unitsPanel) return;
        const p = window.CS.getProgress();
        const tocLinks = unitData.units.map(function (u) {
          return '<a class="unit-toc-link" href="#unit-' + u.unit + '">Unit ' + u.unit + '</a>';
        }).concat(unitData.isLab ? ['<a class="unit-toc-link" href="#lab-experiments">Lab Manual (' + unitData.experiments.length + ')</a>'] : []);

        let html = '<div class="stack-lg">';
        html += '<nav class="unit-toc no-print" aria-label="Unit quick navigation">' +
          '<span class="muted" style="font-size:0.875rem;font-weight:600">Jump to:</span>' +
          tocLinks.join("") +
        '</nav>';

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

        unitData.units.forEach(function (u) {
          const done = window.CS.isUnitComplete(code, u.unit);
          const bmKey = "unit:" + code + "-U" + u.unit;
          const bmed = window.CS.isBookmarked(bmKey);
          const noteKey = code + "-U" + u.unit;
          const noteVal = p.notes[noteKey] || "";

          html += '<article class="card" id="unit-' + u.unit + '">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
              '<h3>' + esc(u.title) + '</h3>' +
              '<div class="row-wrap no-print">' +
                '<button type="button" class="btn btn--sm btn--secondary" data-share-unit="' + u.unit + '">Share Card</button>' +
                '<button type="button" class="btn btn--sm btn--secondary" data-bm="' + esc(bmKey) + '" aria-pressed="' + (bmed ? "true" : "false") + '">' + (bmed ? "Starred" : "Star") + '</button>' +
                '<button type="button" class="btn btn--sm ' + (done ? "btn--primary" : "btn--secondary") + '" data-complete-unit="' + u.unit + '">' + (done ? "Completed" : "Mark Unit Complete") + '</button>' +
              '</div>' +
            '</div>' +
            '<div id="unitAudioMount-' + u.unit + '" class="no-print"></div>' +
            '<p class="muted" style="font-size:0.9375rem"><strong>Syllabus topics:</strong> ' + fmt(u.syllabusTopics) + '</p>' +
            '<p class="measure">' + fmt(u.summary) + '</p>' +
            '<div><h4 style="margin-bottom:8px">Key Concepts &amp; Formulas</h4><ul class="concept-list">' + u.keyConcepts.map(function (k) { return '<li>' + fmt(k) + '</li>'; }).join("") + '</ul></div>' +
            renderWorkedSteps(u.workedExample, fmt) +
            '<div class="glance-box"><h4>Quick Glance (Recall Points)</h4><ul>' + u.quickGlance.map(function (g) { return '<li>' + fmt(g) + '</li>'; }).join("") + '</ul></div>' +
            (function () {
              const uMats = getMaterialsForUnit(u.unit);
              if (!uMats.length) return "";
              return '<details class="card no-print" open style="padding:14px">' +
                '<summary style="cursor:pointer;font-weight:600;color:var(--action)">Unit Study Materials &amp; Notes (' + uMats.length + ')</summary>' +
                '<div id="unitMatReader-' + u.unit + '" hidden style="margin-top:10px"></div>' +
                '<div class="grid-2" style="margin-top:10px">' +
                  uMats.map(function (m) { return renderMaterialCardHtml(m, 'data-unit-read="' + u.unit + '" data-mat-id'); }).join("") +
                '</div>' +
              '</details>';
            })() +
            '<details class="no-print">' +
              '<summary style="cursor:pointer;color:var(--action);font-weight:600;min-height:44px;display:flex;align-items:center">Personal Notes Pad (Autosaved)' + (noteVal ? ' · Saved' : '') + '</summary>' +
              '<div class="stack" style="margin-top:8px">' +
                '<label for="note-' + esc(noteKey) + '" class="sr-only">Personal notes for Unit ' + u.unit + '</label>' +
                '<textarea id="note-' + esc(noteKey) + '" class="textarea-input unit-note-input" data-note-key="' + esc(noteKey) + '" placeholder="Write Markdown-lite revision notes, formulas, or exam reminders for Unit ' + u.unit + '...">' + esc(noteVal) + '</textarea>' +
              '</div>' +
            '</details>' +
          '</article>';
        });

        if (unitData.isLab && unitData.experiments) {
          const minReqMatch = (course.minExperiments || "").match(/(\d+)/);
          const minReq = minReqMatch ? Number(minReqMatch[1]) : unitData.experiments.length;
          const doneExps = unitData.experiments.filter(function (ex) { return window.CS.isExperimentComplete(code, ex.no); }).length;
          const pctExp = Math.min(100, Math.round((doneExps / minReq) * 100));

          html += '<div class="stack" id="lab-experiments">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
              '<h2>Lab Experiments, Viva Drill &amp; Observation Sheets</h2>' +
              '<span class="badge ' + (doneExps >= minReq ? "badge--ok" : "badge--accent") + ' mono">' + doneExps + ' / ' + minReq + ' min required (' + unitData.experiments.length + ' total)</span>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + pctExp + '%"></div></div>' +
            '<div id="vivaDrillMount" class="no-print"></div>';

          unitData.experiments.forEach(function (ex, idx) {
            const exDone = window.CS.isExperimentComplete(code, ex.no);
            const exBmKey = "exp:" + code + "-E" + ex.no;
            const exBmed = window.CS.isBookmarked(exBmKey);
            html += '<article class="card" id="exp-' + esc(ex.no) + '">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
                '<div style="display:flex;gap:10px;align-items:baseline"><span class="badge badge--accent mono">Exp ' + esc(ex.no) + '</span><h3>' + fmt(ex.title) + '</h3></div>' +
                '<div class="row-wrap no-print">' +
                  '<button type="button" class="btn btn--sm btn--secondary" data-bm="' + esc(exBmKey) + '">' + (exBmed ? "Starred" : "Star") + '</button>' +
                  '<button type="button" class="btn btn--sm ' + (exDone ? "btn--primary" : "btn--secondary") + '" data-complete-exp="' + esc(ex.no) + '">' + (exDone ? "Done" : "Mark Done") + '</button>' +
                '</div>' +
              '</div>' +
              '<details open>' +
                '<summary style="cursor:pointer;font-weight:500">Procedure, Viva &amp; Observation Table</summary>' +
                '<div class="stack" style="margin-top:10px">' +
                  '<p><strong>Procedure outline:</strong> ' + fmt(ex.procedure) + '</p>' +
                  '<div><strong>Viva Questions:</strong><ul class="concept-list" style="margin-top:4px">' + ex.viva.map(function (v) { return '<li>' + fmt(v) + '</li>'; }).join("") + '</ul></div>' +
                  '<div class="callout"><strong style="font-size:0.875rem">Observation Columns:</strong> <span class="math-expr" style="font-size:0.9375rem">' + fmt(ex.observationTemplate) + '</span></div>' +
                  window.CS_TOOLS.renderObservationSheetHtml(ex, idx) +
                '</div>' +
              '</details>' +
            '</article>';
          });
          html += '</div>';
        }
        html += '</div>';
        unitsPanel.innerHTML = html;

        wireWorkedSteppers(unitsPanel);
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
        unitData.units.forEach(function (u) {
          const aHost = document.getElementById("unitAudioMount-" + u.unit);
          if (aHost && window.CS_TOOLS.renderAudioBar) {
            window.CS_TOOLS.renderAudioBar(aHost, [u.title + ". " + u.summary].concat(u.quickGlance || []), { label: "Listen Unit" });
          }
        });
        unitsPanel.querySelectorAll("[data-share-unit]").forEach(function (b) {
          b.addEventListener("click", function () {
            const uNum = Number(b.getAttribute("data-share-unit"));
            const uObj = unitData.units.find(function (x) { return Number(x.unit) === uNum; });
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
          window.CS_TOOLS.wireObservationSheets(unitsPanel, code, unitData.experiments);
        }

        unitsPanel.querySelectorAll("button[data-complete-unit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.CS.toggleUnitComplete(code, Number(btn.getAttribute("data-complete-unit")));
            renderUnits();
          });
        });
        unitsPanel.querySelectorAll("button[data-complete-exp]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.CS.toggleExperimentComplete(code, btn.getAttribute("data-complete-exp"));
            renderUnits();
          });
        });
        unitsPanel.querySelectorAll("button[data-bm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.CS.toggleBookmark(btn.getAttribute("data-bm"));
            renderUnits();
          });
        });
        unitsPanel.querySelectorAll("button[data-toggle-mat-read]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.CS.toggleMaterialRead(btn.getAttribute("data-toggle-mat-read"));
            renderUnits();
          });
        });
        unitsPanel.querySelectorAll("button[data-unit-read]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            const uNum = btn.getAttribute("data-unit-read");
            const matId = btn.getAttribute("data-mat-id");
            const item = allMats.find(function (x) { return x.id === matId; });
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
                  '<strong>Reading: ' + esc(item.title) + ' (' + esc(item.format) + ')</strong>' +
                  '<div class="row-wrap">' +
                    '<button type="button" class="btn btn--sm btn--secondary open-mobile-unit-reader">Full-Screen Reader</button>' +
                    '<a class="btn btn--sm btn--primary" href="../' + esc(item.file) + '" download="' + esc(item.fileName) + '">Download Original</a>' +
                    '<button type="button" class="btn btn--sm btn--secondary close-unit-reader">Close Reader</button>' +
                  '</div>' +
                '</div>' +
                (isImg
                  ? '<img src="../' + esc(item.previewFile) + '" alt="' + esc(item.title) + '" style="max-width:100%;height:auto">'
                  : '<iframe class="pyq-frame" style="height:560px" title="' + esc(item.title) + '" src="../' + esc(item.previewFile) + '"></iframe>') +
              '</div>';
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
            rHost.querySelector(".close-unit-reader").addEventListener("click", function () { rHost.hidden = true; rHost.innerHTML = ""; });
            rHost.scrollIntoView({ behavior: "smooth" });
          });
        });

        unitsPanel.querySelectorAll(".unit-toc-link").forEach(function (lnk) {
          lnk.addEventListener("click", function () {
            lnk.scrollIntoView({ inline: "center", block: "nearest" });
          });
        });

        let noteTimer = null;
        unitsPanel.querySelectorAll(".unit-note-input").forEach(function (ta) {
          function saveNote() {
            const pr = window.CS.getProgress();
            pr.notes[ta.getAttribute("data-note-key")] = ta.value;
            window.CS.saveProgress(pr);
          }
          ta.addEventListener("input", function () {
            clearTimeout(noteTimer);
            noteTimer = setTimeout(saveNote, 450);
          });
          ta.addEventListener("blur", function () {
            saveNote();
            window.CS.toast("Unit notes saved");
          });
        });
      }
      renderUnits();

      const resPanel = document.getElementById("panel-resources");
      function renderResources() {
        if (!resPanel) return;
        const tb = course.textbooks.length ? '<ol class="concept-list">' + course.textbooks.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ol>' : '<p class="muted">No separate textbooks listed in R26 syllabus PDF for this course.</p>';
        const sr = course.suggestedReading.length ? '<ol class="concept-list">' + course.suggestedReading.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' : '<p class="muted">No suggested readings listed in R26 syllabus PDF.</p>';
        const ol = course.onlineResources.length ? '<ul class="concept-list">' + course.onlineResources.map(function (r) {
          return r.url ? '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + '</a></li>' : '<li>' + esc(r.label) + '</li>';
        }).join("") + '</ul>' : '<p class="muted">No online resource URLs listed in R26 syllabus PDF.</p>';

        const pairMap = {
          "26PYC01": "26PYC02", "26PYC02": "26PYC01",
          "26CSC01": "26CSC02", "26CSC02": "26CSC01",
          "26EGC01": "26EGC02", "26EGC02": "26EGC01",
          "26ECC40": "26ECC41", "26ECC41": "26ECC40"
        };
        const courseMats = allMats.filter(function (m) {
          return m.course === code || (pairMap[code] && m.course === pairMap[code]);
        });
        const matByUnit = {};
        courseMats.forEach(function (m) {
          const uKey = (code === "26ECC40" && (m.fileName === "labview.pptx" || m.fileName === "labview_myrio_my_DAQ.pptx")) ? "Unit V" : m.unit;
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
              '<div>' +
                '<h3>Offline Course Pack (' + esc(code) + ')</h3>' +
                '<p class="muted" style="font-size:0.875rem">Cache JSON syllabus, MCQs, and all ' + courseMats.length + ' unit PDFs/slides for offline study on phone or bus.</p>' +
              '</div>' +
              '<div class="row-wrap">' +
                (savedOffline ? '<span class="badge badge--ok">Available Offline (' + esc(savedOffline.files) + ' files)</span>' : '') +
                '<button type="button" id="saveCourseOfflineBtn" class="btn btn--sm btn--primary">' + (savedOffline ? "Update Offline Pack" : "Save Offline") + '</button>' +
              '</div>' +
            '</div>' +
            '<div id="offlinePackStatus" hidden style="margin-top:8px">' +
              '<div class="progress-track"><div id="offlinePackBar" class="progress-fill" style="width:0%"></div></div>' +
              '<p id="offlinePackText" class="muted mono" style="font-size:0.8125rem;margin-top:6px"></p>' +
            '</div>' +
          '</div>';

        const matHtml = courseMats.length ? (
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
              '<h3>Course Study Materials, PDFs, PPTs &amp; Lab Files (' + courseMats.length + ')</h3>' +
              '<a class="btn btn--sm btn--secondary" href="materials.html?course=' + esc(code) + '">Open Full Archive</a>' +
            '</div>' +
            '<div id="subjMatReader" hidden style="margin-top:8px"></div>' +
            orderedUnits.map(function (uName) {
              return '<div class="stack" style="margin-top:12px">' +
                '<h4 style="color:var(--action)">' + esc(uName) + ' (' + matByUnit[uName].length + ')</h4>' +
                '<div class="grid-2">' +
                  matByUnit[uName].map(function (m) { return renderMaterialCardHtml(m, "data-subj-read"); }).join("") +
                '</div>' +
              '</div>';
            }).join("") +
          '</div>'
        ) : "";

        resPanel.innerHTML = '<div class="stack-lg">' +
          offlinePackCard +
          matHtml +
          '<div class="card"><h3>Text Books (R26 Syllabus)</h3>' + tb + '</div>' +
          '<div class="card"><h3>Suggested Reading</h3>' + sr + '</div>' +
          '<div class="card"><h3>Online Resources &amp; Virtual Labs</h3>' + ol + '</div>' +
        '</div>';

        const offlineBtn = document.getElementById("saveCourseOfflineBtn");
        if (offlineBtn && window.CS_OFFLINE) {
          offlineBtn.addEventListener("click", function () {
            const stBox = document.getElementById("offlinePackStatus");
            const stBar = document.getElementById("offlinePackBar");
            const stTxt = document.getElementById("offlinePackText");
            offlineBtn.disabled = true;
            if (stBox) stBox.hidden = false;
            window.CS_OFFLINE.saveCoursePack(code, function (prog) {
              const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
              const mb = (prog.bytes / 1048576).toFixed(1);
              if (stBar) stBar.style.width = pct + "%";
              if (stTxt) stTxt.textContent = "Caching " + prog.done + " / " + prog.total + " files · " + mb + " MB";
            }).then(function (res) {
              window.CS.toast(code + " saved for offline reading (" + res.files + " files)");
              renderResources();
            }).catch(function () {
              offlineBtn.disabled = false;
              if (stTxt) stTxt.textContent = "Offline Cache Storage requires HTTPS or localhost.";
              window.CS.toast("Offline pack unavailable over file://");
            });
          });
        }

        resPanel.querySelectorAll("[data-toggle-mat-read]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.CS.toggleMaterialRead(btn.getAttribute("data-toggle-mat-read"));
            renderResources();
            renderUnits();
          });
        });

        resPanel.querySelectorAll("[data-subj-read]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            const item = courseMats.find(function (x) { return x.id === btn.getAttribute("data-subj-read"); });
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
                  '<strong>Reading: ' + esc(item.title) + ' (' + esc(item.format) + ')</strong>' +
                  '<div class="row-wrap">' +
                    '<button type="button" id="openMobSubjReader" class="btn btn--sm btn--secondary">Full-Screen Reader</button>' +
                    '<a class="btn btn--sm btn--primary" href="../' + esc(item.file) + '" download="' + esc(item.fileName) + '">Download Original</a>' +
                    '<button type="button" id="closeSubjReader" class="btn btn--sm btn--secondary">Close Reader</button>' +
                  '</div>' +
                '</div>' +
                (isImg
                  ? '<img src="../' + esc(item.previewFile) + '" alt="' + esc(item.title) + '" style="max-width:100%;height:auto">'
                  : '<iframe class="pyq-frame" style="height:600px" title="' + esc(item.title) + '" src="../' + esc(item.previewFile) + '"></iframe>') +
              '</div>';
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
            document.getElementById("closeSubjReader").addEventListener("click", function () { rHost.hidden = true; rHost.innerHTML = ""; });
            rHost.scrollIntoView({ behavior: "smooth" });
          });
        });
      }
      renderResources();

      const fcPanel = document.getElementById("panel-flashcards");
      if (fcPanel && code === "26EGC01" && window.CS_EGC_FLASHCARDS) {
        window.CS_EGC_FLASHCARDS.render(fcPanel);
      }

      const qbPanel = document.getElementById("panel-qb");
      if (qbPanel) {
        const allQb = [];
        unitData.units.forEach(function (u) {
          (u.questionBank || []).forEach(function (q) { allQb.push(q); });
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
          const unitOpts = '<option value="all">All Units / Modules</option>' + unitData.units.map(function (u) {
            return '<option value="' + u.unit + '"' + (qbUnit === String(u.unit) ? " selected" : "") + '>Unit ' + u.unit + '</option>';
          }).join("");
          const diffOpts = ["all", "Easy", "Medium", "Hard"].map(function (d) {
            return '<option value="' + d + '"' + (qbDiff === d ? " selected" : "") + '>' + (d === "all" ? "All Difficulties" : d) + '</option>';
          }).join("");

          qbPanel.innerHTML =
            '<div class="filter-bar">' +
              '<label for="qbUnitSel" class="muted">Unit:</label><select id="qbUnitSel" class="select-input">' + unitOpts + '</select>' +
              '<label for="qbDiffSel" class="muted">Difficulty:</label><select id="qbDiffSel" class="select-input">' + diffOpts + '</select>' +
              '<button type="button" id="qbStarFilterBtn" class="btn btn--sm ' + (qbOnlyStarred ? "btn--primary" : "btn--secondary") + '" aria-pressed="' + (qbOnlyStarred ? "true" : "false") + '">Bookmarked Only</button>' +
              '<span class="muted mono" style="font-size:0.875rem">' + filtered.length + ' questions</span>' +
            '</div>' +
            (filtered.length ? '<div class="stack">' +
              filtered.map(function (q) {
                const dBadge = q.difficulty === "Hard" ? "badge--err" : (q.difficulty === "Medium" ? "badge--warn" : "badge--ok");
                const bmKey = "qb:" + q.id;
                const starred = window.CS.isBookmarked(bmKey);
                return '<article class="card" id="qb-' + esc(q.id) + '">' +
                  '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center">' +
                    '<div class="row-wrap">' +
                      '<span class="mono badge badge--neutral">' + esc(q.id) + '</span>' +
                      '<span class="badge badge--accent">Unit ' + esc(q.unit) + ' · ' + esc(q.type) + '</span>' +
                      '<span class="badge ' + dBadge + '">' + esc(q.difficulty) + '</span>' +
                      '<span class="badge badge--neutral">source: ' + esc(q.source) + '</span>' +
                    '</div>' +
                    '<button type="button" class="btn btn--sm btn--secondary no-print" data-qb-bm="' + esc(bmKey) + '">' + (starred ? "Starred" : "Star") + '</button>' +
                  '</div>' +
                  '<p style="font-weight:500">' + fmt(q.question) + '</p>' +
                  '<details><summary style="cursor:pointer;color:var(--action);font-weight:500;min-height:44px;display:flex;align-items:center">Show key approach / answer hint</summary><p class="muted" style="margin-top:8px">' + fmt(q.hint) + '</p></details>' +
                '</article>';
              }).join("") +
            '</div>' : '<div class="callout callout--warn"><strong>No Question Bank items match your current filter.</strong><div style="margin-top:10px"><button type="button" id="qbResetFiltersBtn" class="btn btn--sm btn--secondary">Clear Filters</button></div></div>');

          document.getElementById("qbUnitSel").addEventListener("change", function (e) { qbUnit = e.target.value; window.CS.announce("Question bank filtered."); renderQb(); });
          document.getElementById("qbDiffSel").addEventListener("change", function (e) { qbDiff = e.target.value; window.CS.announce("Question bank filtered."); renderQb(); });
          document.getElementById("qbStarFilterBtn").addEventListener("click", function () { qbOnlyStarred = !qbOnlyStarred; renderQb(); });
          const resetBtn = document.getElementById("qbResetFiltersBtn");
          if (resetBtn) resetBtn.addEventListener("click", function () { qbUnit = "all"; qbDiff = "all"; qbOnlyStarred = false; renderQb(); });
          qbPanel.querySelectorAll("[data-qb-bm]").forEach(function (b) {
            b.addEventListener("click", function () { window.CS.toggleBookmark(b.getAttribute("data-qb-bm")); renderQb(); });
          });
        }
        renderQb();
      }

      function computeWeakUnits() {
        const p = window.CS.getProgress();
        const byUnit = {};
        unitData.units.forEach(function (u) {
          byUnit[String(u.unit)] = { unit: Number(u.unit), title: u.title, scores: [] };
        });
        (p.quizAttempts || []).forEach(function (a) {
          if (a.course !== code || !a.unitBreakdown) return;
          Object.keys(a.unitBreakdown).forEach(function (uKey) {
            const b = a.unitBreakdown[uKey];
            if (b && b.total > 0 && byUnit[String(uKey)]) {
              byUnit[String(uKey)].scores.push(Math.round((b.correct / b.total) * 100));
            }
          });
        });
        (p.revisionAttempts || []).forEach(function (r) {
          if (r.course !== code || !r.unitBreakdown) return;
          Object.keys(r.unitBreakdown).forEach(function (uKey) {
            const b = r.unitBreakdown[uKey];
            if (b && b.total > 0 && byUnit[String(uKey)]) {
              byUnit[String(uKey)].scores.push(Math.round((b.correct / b.total) * 100));
            }
          });
        });
        const weak = Object.values(byUnit).map(function (entry) {
          if (!entry.scores.length) return null;
          const avg = Math.round(entry.scores.reduce(function (s, v) { return s + v; }, 0) / entry.scores.length);
          return { unit: entry.unit, title: entry.title, avg: avg, attempts: entry.scores.length };
        }).filter(function (x) { return x && x.avg < 60; });
        weak.sort(function (a, b) { return a.avg - b.avg || a.unit - b.unit; });
        return weak.slice(0, 3);
      }

      function buildAutoDrillPool(weakList) {
        if (!mcqData || !mcqData.questions || !mcqData.questions.length) return [];
        const unitSet = {};
        weakList.forEach(function (w) { unitSet[String(w.unit)] = true; });
        const pool = mcqData.questions.filter(function (q) { return unitSet[String(q.unit)]; });
        const chosen = pool.length ? pool.slice() : mcqData.questions.slice();
        return shuffleArray(chosen).slice(0, 10);
      }

      function renderWeakDrillCalloutHtml() {
        const weak = computeWeakUnits();
        if (!weak.length) return "";
        const summary = weak.map(function (w) { return "Unit " + w.unit + " (" + w.avg + "%)"; }).join(" · ");
        return '<div class="callout callout--warn" style="margin-top:12px">' +
          '<strong>Weak Units Below 60%: ' + esc(summary) + '</strong>' +
          '<p style="margin-top:4px;font-size:0.9375rem">Targeted 10-question quiz assembled from your lowest-scoring units.</p>' +
          '<div class="row-wrap" style="margin-top:8px">' +
            '<button type="button" class="btn btn--sm btn--primary" data-launch-autodrill="1">Drill your weakest 3 units</button>' +
          '</div>' +
        '</div>';
      }

      let launchAutoDrill = null;
      const mcqPanel = document.getElementById("panel-mcq");
      if (mcqPanel && mcqData) {
        let selectedUnit = String(unitData.units[0].unit);
        let shuffleMode = false;
        let confidenceMode = false;
        let onlyBookmarked = false;
        let customPool = null;
        let customLabel = "";
        let kbFocusIdx = 0;
        let quizStart = Date.now();

        launchAutoDrill = function () {
          const weak = computeWeakUnits();
          const targets = weak.length ? weak : unitData.units.slice(0, 3).map(function (u) {
            return { unit: u.unit, title: u.title, avg: 0 };
          });
          customPool = buildAutoDrillPool(targets);
          customLabel = weak.length
            ? ("Weak-Unit Auto-Drill: " + weak.map(function (w) { return "U" + w.unit + " (" + w.avg + "%)"; }).join(", "))
            : "Starter Auto-Drill (10 MCQs)";
          onlyBookmarked = false;
          renderQuiz();
        };

        function buildDisplayQuestions() {
          let base = customPool ? customPool.slice() : mcqData.questions.filter(function (q) {
            if (onlyBookmarked) return window.CS.isBookmarked("mcq:" + q.id);
            return String(q.unit) === selectedUnit;
          });
          if (shuffleMode) base = shuffleArray(base);
          return base.map(function (q) {
            const indexed = q.options.map(function (text, origIdx) { return { text: text, isAns: origIdx === q.answer }; });
            const opts = shuffleMode ? shuffleArray(indexed) : indexed;
            const trueIdx = opts.findIndex(function (o) { return o.isAns; });
            return {
              id: q.id,
              unit: q.unit,
              topic: q.topic,
              difficulty: q.difficulty,
              question: q.question,
              options: opts.map(function (o) { return o.text; }),
              answer: trueIdx,
              explanation: q.explanation
            };
          });
        }

        function renderQuiz() {
          const qs = buildDisplayQuestions();
          quizStart = Date.now();
          kbFocusIdx = 0;
          const p = window.CS.getProgress();

          const unitButtons = unitData.units.map(function (u) {
            const active = !customPool && !onlyBookmarked && String(u.unit) === selectedUnit;
            return '<button type="button" class="btn btn--sm ' + (active ? "btn--primary" : "btn--secondary") + '" data-q-unit="' + u.unit + '">Unit ' + u.unit + '</button>';
          }).join("");

          const unitCheckboxes = unitData.units.map(function (u) {
            return '<label class="row-wrap"><input type="checkbox" name="cbUnit" value="' + u.unit + '" checked><span>Unit ' + u.unit + '</span></label>';
          }).join("");

          mcqPanel.innerHTML =
            '<div class="stack">' +
              '<div class="filter-bar" style="margin-bottom:0">' +
                unitButtons +
                '<button type="button" id="mcqStarBtn" class="btn btn--sm ' + (onlyBookmarked && !customPool ? "btn--primary" : "btn--secondary") + '">Bookmarked</button>' +
                '<button type="button" id="autoDrillTopBtn" class="btn btn--sm btn--secondary">Drill Weakest Units</button>' +
                '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="mcqShuffleChk"' + (shuffleMode ? " checked" : "") + '><span>Shuffle Qs &amp; Options</span></label>' +
                '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="mcqConfChk"' + (confidenceMode ? " checked" : "") + '><span>Confidence Mode (Sure/Guess)</span></label>' +
                '<span class="muted mono" style="font-size:0.875rem">' + (customLabel ? esc(customLabel) + " · " : "") + qs.length + ' MCQs</span>' +
              '</div>' +
              '<details class="card">' +
                '<summary style="cursor:pointer;font-weight:600">Custom Multi-Unit Quiz Builder (10–40 Questions)</summary>' +
                '<div class="stack" style="margin-top:12px">' +
                  '<div class="row-wrap">' + unitCheckboxes + '</div>' +
                  '<div class="row-wrap">' +
                    '<label for="cbDiffSel" class="muted">Difficulty:</label>' +
                    '<select id="cbDiffSel" class="select-input"><option value="all">All</option><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option></select>' +
                    '<label for="cbCountSel" class="muted">Count:</label>' +
                    '<select id="cbCountSel" class="select-input"><option value="10">10</option><option value="15">15</option><option value="20" selected>20</option><option value="30">30</option><option value="40">40</option></select>' +
                    '<button type="button" id="buildCustomQuizBtn" class="btn btn--sm btn--primary">Build Custom Quiz</button>' +
                    (customPool ? '<button type="button" id="exitCustomQuizBtn" class="btn btn--sm btn--secondary">Exit Custom Mode</button>' : '') +
                  '</div>' +
                '</div>' +
              '</details>' +
              '<p class="muted" style="font-size:0.8125rem">Keyboard: 1–4 pick option · J/K next/prev question · Ctrl+Enter submit</p>' +
              (qs.length ? '<form id="mcqForm">' +
                qs.map(function (q, idx) {
                  const bmKey = "mcq:" + q.id;
                  const starred = window.CS.isBookmarked(bmKey);
                  const flagged = !!p.flaggedMcqs[q.id];
                  return '<div class="quiz-card' + (idx === 0 ? " is-kb-focus" : "") + '" id="mcq-' + esc(q.id) + '" data-qid="' + esc(q.id) + '" data-qidx="' + idx + '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">' +
                      '<span class="mono muted" style="font-size:0.8125rem">Q' + (idx + 1) + ' · U' + q.unit + ' · ' + esc(q.topic) + '</span>' +
                      '<div class="row-wrap">' +
                        '<span class="badge badge--neutral">' + esc(q.difficulty) + '</span>' +
                        '<button type="button" class="btn btn--sm btn--secondary" data-mcq-bm="' + esc(bmKey) + '">' + (starred ? "Starred" : "Star") + '</button>' +
                        '<button type="button" class="btn btn--sm btn--secondary" data-mcq-flag="' + esc(q.id) + '" data-mcq-unit="' + q.unit + '">' + (flagged ? "Flagged" : "Flag") + '</button>' +
                      '</div>' +
                    '</div>' +
                    '<p style="font-weight:500">' + fmt(q.question) + '</p>' +
                    '<div class="quiz-options">' +
                      q.options.map(function (opt, oi) {
                        return '<label class="quiz-opt"><input type="radio" name="q_' + idx + '" value="' + oi + '"><span>' + fmt(opt) + '</span></label>';
                      }).join("") +
                    '</div>' +
                    (confidenceMode ? '<div class="row-wrap" style="margin-top:10px"><span class="muted" style="font-size:0.875rem">Confidence:</span><label class="row-wrap"><input type="radio" name="conf_' + idx + '" value="sure" checked><span>Sure</span></label><label class="row-wrap"><input type="radio" name="conf_' + idx + '" value="guess"><span>Guess</span></label></div>' : '') +
                    '<div class="quiz-exp" hidden></div>' +
                  '</div>';
                }).join("") +
                '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px">' +
                  '<button type="submit" class="btn btn--primary">Submit Quiz</button>' +
                  '<button type="button" id="resetQuizBtn" class="btn btn--secondary">Reset</button>' +
                '</div>' +
              '</form>' : '<div class="callout callout--warn"><strong>No MCQs match this filter.</strong><div style="margin-top:10px"><button type="button" id="mcqClearFilterBtn" class="btn btn--sm btn--secondary">Show Unit 1 MCQs</button></div></div>') +
              '<div id="mcqResult" style="margin-top:16px"></div>' +
            '</div>';

          mcqPanel.querySelectorAll("button[data-q-unit]").forEach(function (b) {
            b.addEventListener("click", function () {
              customPool = null;
              customLabel = "";
              onlyBookmarked = false;
              selectedUnit = b.getAttribute("data-q-unit");
              renderQuiz();
            });
          });
          document.getElementById("mcqStarBtn").addEventListener("click", function () {
            customPool = null;
            customLabel = "Bookmarked MCQs";
            onlyBookmarked = !onlyBookmarked;
            if (!onlyBookmarked) customLabel = "";
            renderQuiz();
          });
          document.getElementById("mcqShuffleChk").addEventListener("change", function (e) { shuffleMode = e.target.checked; renderQuiz(); });
          document.getElementById("mcqConfChk").addEventListener("change", function (e) { confidenceMode = e.target.checked; renderQuiz(); });

          const clrBtn = document.getElementById("mcqClearFilterBtn");
          if (clrBtn) clrBtn.addEventListener("click", function () { onlyBookmarked = false; customPool = null; customLabel = ""; selectedUnit = String(unitData.units[0].unit); renderQuiz(); });

          const exitCustom = document.getElementById("exitCustomQuizBtn");
          if (exitCustom) exitCustom.addEventListener("click", function () { customPool = null; customLabel = ""; renderQuiz(); });

          const topAutoBtn = document.getElementById("autoDrillTopBtn");
          if (topAutoBtn && launchAutoDrill) {
            topAutoBtn.addEventListener("click", function () { launchAutoDrill(); });
          }

          document.getElementById("buildCustomQuizBtn").addEventListener("click", function () {
            const units = Array.from(mcqPanel.querySelectorAll('input[name="cbUnit"]:checked')).map(function (c) { return Number(c.value); });
            const diff = document.getElementById("cbDiffSel").value;
            const count = Number(document.getElementById("cbCountSel").value);
            const matched = mcqData.questions.filter(function (q) {
              return units.indexOf(Number(q.unit)) !== -1 && (diff === "all" || q.difficulty === diff);
            });
            customPool = shuffleArray(matched).slice(0, count);
            customLabel = "Custom (" + customPool.length + " Qs)";
            onlyBookmarked = false;
            renderQuiz();
          });

          mcqPanel.querySelectorAll("[data-mcq-bm]").forEach(function (b) {
            b.addEventListener("click", function () {
              const active = window.CS.toggleBookmark(b.getAttribute("data-mcq-bm"));
              b.textContent = active ? "Starred" : "Star";
            });
          });
          mcqPanel.querySelectorAll("[data-mcq-flag]").forEach(function (b) {
            b.addEventListener("click", function () {
              const qid = b.getAttribute("data-mcq-flag");
              const u = Number(b.getAttribute("data-mcq-unit"));
              const pr = window.CS.getProgress();
              if (pr.flaggedMcqs[qid]) {
                delete pr.flaggedMcqs[qid];
                b.textContent = "Flag";
                window.CS.toast("Unflagged " + qid);
              } else {
                pr.flaggedMcqs[qid] = { id: qid, course: code, unit: u, date: new Date().toISOString() };
                b.textContent = "Flagged";
                window.CS.toast("Flagged " + qid + " for review");
              }
              window.CS.saveProgress(pr);
            });
          });

          const resetBtn = document.getElementById("resetQuizBtn");
          if (resetBtn) resetBtn.addEventListener("click", renderQuiz);

          const form = document.getElementById("mcqForm");
          if (form) {
            form.addEventListener("keydown", function (e) {
              const cards = Array.from(form.querySelectorAll(".quiz-card"));
              if (!cards.length) return;
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                form.requestSubmit();
                return;
              }
              const k = e.key.toLowerCase();
              if (k === "j" || k === "k") {
                e.preventDefault();
                cards[kbFocusIdx].classList.remove("is-kb-focus");
                kbFocusIdx = k === "j" ? Math.min(cards.length - 1, kbFocusIdx + 1) : Math.max(0, kbFocusIdx - 1);
                cards[kbFocusIdx].classList.add("is-kb-focus");
                cards[kbFocusIdx].scrollIntoView({ block: "center" });
              } else if (e.key >= "1" && e.key <= "4") {
                const oi = Number(e.key) - 1;
                const radio = cards[kbFocusIdx].querySelector('input[type="radio"][name="q_' + kbFocusIdx + '"][value="' + oi + '"]');
                if (radio) radio.checked = true;
              }
            });

            form.addEventListener("submit", function (e) {
              e.preventDefault();
              const elapsed = Math.max(1, Math.round((Date.now() - quizStart) / 1000));
              let score = 0;
              const wrongOriginals = [];
              const unitStats = {};
              const luckyGuesses = [];
              const confidentMistakes = [];

              qs.forEach(function (q, idx) {
                const card = mcqPanel.querySelector('[data-qid="' + q.id + '"]');
                const checked = card.querySelector('input[name="q_' + idx + '"]:checked');
                const chosen = checked ? Number(checked.value) : -1;
                const confEl = card.querySelector('input[name="conf_' + idx + '"]:checked');
                const conf = confEl ? confEl.value : "sure";
                if (!unitStats[q.unit]) unitStats[q.unit] = { right: 0, total: 0 };
                unitStats[q.unit].total++;

                const labels = card.querySelectorAll(".quiz-opt");
                labels.forEach(function (l, oi) {
                  l.classList.remove("is-correct", "is-wrong");
                  if (oi === q.answer) l.classList.add("is-correct");
                  else if (oi === chosen) l.classList.add("is-wrong");
                });
                const expEl = card.querySelector(".quiz-exp");
                expEl.hidden = false;
                if (chosen === q.answer) {
                  score++;
                  unitStats[q.unit].right++;
                  if (confidenceMode && conf === "guess") luckyGuesses.push(q.topic);
                  expEl.innerHTML = '<span style="color:var(--ok)">' + CHECK_SVG + '</span><div><strong style="color:var(--ok)">Correct.</strong> ' + fmt(q.explanation) + '</div>';
                } else {
                  const orig = mcqData.questions.find(function (m) { return m.id === q.id; });
                  if (orig) {
                    wrongOriginals.push(orig);
                    if (window.CS.recordMistake) window.CS.recordMistake(Object.assign({ course: code }, orig));
                  }
                  if (confidenceMode && conf === "sure") confidentMistakes.push(q.topic);
                  expEl.innerHTML = '<span style="color:var(--err)">' + CROSS_SVG + '</span><div><strong style="color:var(--err)">Incorrect.</strong> Correct answer: <strong>' + fmt(q.options[q.answer]) + '</strong>. ' + fmt(q.explanation) + '</div>';
                }
              });

              const pct = Math.round((score / qs.length) * 100);
              window.CS.recordQuizAttempt({
                course: code,
                unit: customPool ? 0 : Number(selectedUnit),
                score: score,
                total: qs.length,
                pct: pct,
                seconds: elapsed,
                unitBreakdown: unitStats,
                wrongTopics: Array.from(new Set(wrongOriginals.map(function (w) { return w.topic; }))),
                date: new Date().toISOString()
              });
              window.CS.announce("Quiz scored " + score + " out of " + qs.length + ", " + pct + " percent.");
              if (window.CSPlatform && window.CSPlatform.haptic) {
                window.CSPlatform.haptic("success");
              }

              const resEl = document.getElementById("mcqResult");
              resEl.innerHTML =
                '<div class="callout ' + (pct >= 70 ? "callout--ok" : "callout--warn") + '">' +
                  '<h3>Score: ' + score + ' / ' + qs.length + ' (' + pct + '%) · Time: ' + window.CS.formatDuration(elapsed) + '</h3>' +
                  (confidenceMode ? '<p style="margin-top:8px">Confidence breakdown: <strong>' + confidentMistakes.length + ' Confident Mistakes</strong> · <strong>' + luckyGuesses.length + ' Lucky Guesses</strong>.</p>' : '') +
                  '<div class="row-wrap" style="margin-top:10px">' +
                    (wrongOriginals.length ? '<button type="button" id="retryMissedMcqBtn" class="btn btn--sm btn--primary">Retry Missed Questions (' + wrongOriginals.length + ')</button>' : '<span>All answers correct. Saved to Progress Dashboard.</span>') +
                    '<button type="button" id="shareMcqCardBtn" class="btn btn--sm btn--secondary">Share Score Card</button>' +
                  '</div>' +
                '</div>' +
                renderWeakDrillCalloutHtml();
              const autoBtn = resEl.querySelector("[data-launch-autodrill]");
              if (autoBtn && launchAutoDrill) {
                autoBtn.addEventListener("click", function () {
                  launchAutoDrill();
                  mcqPanel.scrollIntoView({ behavior: "smooth" });
                });
              }
              const shareMcqBtn = document.getElementById("shareMcqCardBtn");
              if (shareMcqBtn && window.CS_TOOLS && window.CS_TOOLS.shareStudyCard) {
                shareMcqBtn.addEventListener("click", function () {
                  window.CS_TOOLS.shareStudyCard({
                    badge: code + " MCQ QUIZ",
                    title: course.title,
                    highlight: score + "/" + qs.length + " (" + pct + "%)",
                    lines: [
                      "Duration: " + window.CS.formatDuration(elapsed),
                      wrongOriginals.length ? ("Mistake Vault updated: " + wrongOriginals.length + " item(s)") : "Zero mistakes recorded!"
                    ],
                    url: location.href,
                    filename: code + "-mcq-score"
                  });
                });
              }

              const retryBtn = document.getElementById("retryMissedMcqBtn");
              if (retryBtn) {
                retryBtn.addEventListener("click", function () {
                  customPool = wrongOriginals;
                  customLabel = "Missed Questions Retake";
                  renderQuiz();
                });
              }
              resEl.scrollIntoView({ behavior: "smooth" });
            });
          }
        }
        renderQuiz();
      }

      const revPanel = document.getElementById("panel-revision");
      if (revPanel && revData) {
        let timerHandle = null;
        let customRevPool = null;

        function renderRevisionIntro() {
          if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
          revPanel.innerHTML =
            '<div class="card">' +
              '<h3>' + esc(revData.title) + '</h3>' +
              '<p class="muted measure">Mixed timed test drawing ' + revData.questions.length + ' questions across all units of ' + esc(course.code) + '. Duration: ' + revData.durationMinutes + ' minutes.</p>' +
              '<div class="row-wrap">' +
                '<button type="button" id="startRevBtn" class="btn btn--primary">Start Standard Revision Test</button>' +
                '<button type="button" id="startExamSimBtn" class="btn btn--secondary">Start Strict Exam Simulation (Palette + Locked Hints)</button>' +
              '</div>' +
            '</div>';
          document.getElementById("startRevBtn").addEventListener("click", function () { customRevPool = null; startRevisionTest(false); });
          document.getElementById("startExamSimBtn").addEventListener("click", function () { customRevPool = null; startRevisionTest(true); });
        }

        function startRevisionTest(strictMode) {
          const qs = customRevPool ? customRevPool.slice() : revData.questions;
          let remaining = revData.durationMinutes * 60;
          const startTs = Date.now();
          let activeQ = 0;
          const answers = {};
          const marked = {};

          function renderPalette() {
            const pal = document.getElementById("examPalette");
            if (!pal) return;
            pal.innerHTML = qs.map(function (_, idx) {
              const cls = ["q-pal-btn"];
              if (answers[idx] !== undefined) cls.push("is-answered");
              if (marked[idx]) cls.push("is-marked");
              if (strictMode && idx === activeQ) cls.push("is-current");
              return '<button type="button" class="' + cls.join(" ") + '" data-pal-idx="' + idx + '">' + (idx + 1) + '</button>';
            }).join("");
            pal.querySelectorAll("[data-pal-idx]").forEach(function (b) {
              b.addEventListener("click", function () {
                activeQ = Number(b.getAttribute("data-pal-idx"));
                syncStrictVisibility();
                const sheet = document.getElementById("examPaletteSheet");
                if (sheet && window.innerWidth <= 720) sheet.hidden = true;
              });
            });
            const palToggle = document.getElementById("togglePaletteSheetBtn");
            if (palToggle) {
              const answeredCount = Object.keys(answers).length;
              palToggle.textContent = "Palette (" + answeredCount + "/" + qs.length + ")";
            }
          }

          function syncStrictVisibility() {
            if (!strictMode) return;
            revPanel.querySelectorAll(".rev-q-card").forEach(function (el, i) {
              el.hidden = i !== activeQ;
            });
            const sMark = document.getElementById("stickyMarkRevBtn");
            if (sMark) {
              sMark.textContent = marked[activeQ] ? "Marked" : "Mark";
            }
            renderPalette();
          }

          revPanel.innerHTML =
            '<div class="filter-bar" style="justify-content:space-between">' +
              '<strong>' + esc(revData.title) + (strictMode ? " (Exam Simulation)" : "") + ' (' + qs.length + ' Qs)</strong>' +
              '<span id="revTimer" class="badge badge--accent mono" style="font-size:1rem">Time left: ' + window.CS.formatDuration(remaining) + '</span>' +
            '</div>' +
            (strictMode ? '<div id="examPaletteSheet" class="card exam-palette-sheet" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><strong>Question Palette</strong><span class="muted" style="font-size:0.8125rem">Green = Answered · Amber = Marked</span></div><div id="examPalette" class="q-palette"></div></div>' : '') +
            '<form id="revForm">' +
              qs.map(function (q, idx) {
                return '<div class="quiz-card rev-q-card" data-rqid="' + esc(q.id) + '">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">' +
                    '<span class="mono muted" style="font-size:0.8125rem">Q' + (idx + 1) + ' · Unit ' + q.unit + ' · ' + esc(q.topic) + '</span>' +
                    '<div class="row-wrap">' +
                      '<span class="badge badge--neutral">' + esc(q.difficulty) + '</span>' +
                      (strictMode ? '<button type="button" class="btn btn--sm btn--secondary mark-rev-btn" data-m-idx="' + idx + '">Mark for Review</button>' : '') +
                    '</div>' +
                  '</div>' +
                  '<p style="font-weight:500">' + fmt(q.question) + '</p>' +
                  '<div class="quiz-options">' +
                    q.options.map(function (opt, oi) {
                      return '<label class="quiz-opt"><input type="radio" name="rq_' + idx + '" value="' + oi + '"><span>' + fmt(opt) + '</span></label>';
                    }).join("") +
                  '</div>' +
                  '<div class="quiz-exp" hidden></div>' +
                '</div>';
              }).join("") +
              (strictMode ? '<div id="examStickyBar" class="exam-sticky-bar no-print">' +
                '<button type="button" id="strictPrevBtn" class="btn btn--sm btn--secondary">Prev</button>' +
                '<button type="button" id="togglePaletteSheetBtn" class="btn btn--sm btn--secondary">Palette (0/' + qs.length + ')</button>' +
                '<button type="button" id="stickyMarkRevBtn" class="btn btn--sm btn--secondary">Mark</button>' +
                '<button type="button" id="strictNextBtn" class="btn btn--sm btn--secondary">Next</button>' +
                '<button type="submit" class="btn btn--sm btn--primary">Submit</button>' +
              '</div>' : '<div style="display:flex;gap:12px;flex-wrap:wrap"><button type="submit" class="btn btn--primary">Submit Revision Test</button><button type="button" id="cancelRevBtn" class="btn btn--secondary">Restart</button></div>') +
              (strictMode ? '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px"><button type="submit" class="btn btn--primary">Submit Revision Test</button><button type="button" id="cancelRevBtn" class="btn btn--secondary">Restart</button></div>' : '') +
            '</form>' +
            '<div id="revResult" style="margin-top:24px"></div>';

          if (strictMode) {
            const sheet = document.getElementById("examPaletteSheet");
            if (sheet && window.innerWidth <= 720) sheet.hidden = true;
            const sheetToggle = document.getElementById("togglePaletteSheetBtn");
            if (sheetToggle && sheet) {
              sheetToggle.addEventListener("click", function () {
                sheet.hidden = !sheet.hidden;
              });
            }
            const stickyMark = document.getElementById("stickyMarkRevBtn");
            if (stickyMark) {
              stickyMark.addEventListener("click", function () {
                marked[activeQ] = !marked[activeQ];
                const qBtn = revPanel.querySelector('.mark-rev-btn[data-m-idx="' + activeQ + '"]');
                if (qBtn) qBtn.textContent = marked[activeQ] ? "Marked" : "Mark for Review";
                syncStrictVisibility();
              });
            }
            revPanel.querySelectorAll('input[type="radio"]').forEach(function (r) {
              r.addEventListener("change", function () {
                const idx = Number(r.name.split("_")[1]);
                answers[idx] = Number(r.value);
                renderPalette();
              });
            });
            revPanel.querySelectorAll(".mark-rev-btn").forEach(function (b) {
              b.addEventListener("click", function () {
                const idx = Number(b.getAttribute("data-m-idx"));
                marked[idx] = !marked[idx];
                b.textContent = marked[idx] ? "Marked" : "Mark for Review";
                syncStrictVisibility();
              });
            });
            document.getElementById("strictPrevBtn").addEventListener("click", function () {
              activeQ = Math.max(0, activeQ - 1);
              syncStrictVisibility();
            });
            document.getElementById("strictNextBtn").addEventListener("click", function () {
              activeQ = Math.min(qs.length - 1, activeQ + 1);
              syncStrictVisibility();
            });
            syncStrictVisibility();
          }

          function submitRevision() {
            if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
            const elapsed = Math.max(1, Math.round((Date.now() - startTs) / 1000));
            let score = 0;
            const topicMiss = {};
            const missedQs = [];
            const unitBreakdownRev = {};
            qs.forEach(function (q, idx) {
              const card = revPanel.querySelector('[data-rqid="' + q.id + '"]');
              card.hidden = false;
              const checked = card.querySelector('input[name="rq_' + idx + '"]:checked');
              const chosen = checked ? Number(checked.value) : -1;
              const uKey = String(q.unit || 1);
              if (!unitBreakdownRev[uKey]) unitBreakdownRev[uKey] = { correct: 0, total: 0 };
              unitBreakdownRev[uKey].total += 1;
              card.querySelectorAll(".quiz-opt").forEach(function (l, oi) {
                l.classList.remove("is-correct", "is-wrong");
                if (oi === q.answer) l.classList.add("is-correct");
                else if (oi === chosen) l.classList.add("is-wrong");
              });
              const expEl = card.querySelector(".quiz-exp");
              expEl.hidden = false;
              if (chosen === q.answer) {
                score++;
                unitBreakdownRev[uKey].correct += 1;
                expEl.innerHTML = '<span style="color:var(--ok)">' + CHECK_SVG + '</span><div><strong style="color:var(--ok)">Correct.</strong> ' + fmt(q.explanation) + '</div>';
              } else {
                missedQs.push(q);
                if (window.CS.recordMistake) window.CS.recordMistake(Object.assign({ course: code }, q));
                const key = "Unit " + q.unit + ": " + q.topic;
                topicMiss[key] = (topicMiss[key] || 0) + 1;
                expEl.innerHTML = '<span style="color:var(--err)">' + CROSS_SVG + '</span><div><strong style="color:var(--err)">Incorrect.</strong> Correct: <strong>' + fmt(q.options[q.answer]) + '</strong>. ' + fmt(q.explanation) + '</div>';
              }
            });
            const pct = Math.round((score / qs.length) * 100);
            const reviseTopics = Object.keys(topicMiss);
            window.CS.recordRevisionAttempt({
              course: code,
              score: score,
              total: qs.length,
              pct: pct,
              seconds: elapsed,
              unitBreakdown: unitBreakdownRev,
              weakTopics: reviseTopics,
              date: new Date().toISOString()
            });
            window.CS.announce("Revision test scored " + pct + " percent.");
            const resEl = document.getElementById("revResult");
            resEl.innerHTML =
              '<div class="callout ' + (pct >= 70 ? "callout--ok" : "callout--warn") + '">' +
                '<h3>Revision Test Score: ' + score + ' / ' + qs.length + ' (' + pct + '%) · Time: ' + window.CS.formatDuration(elapsed) + '</h3>' +
                (reviseTopics.length ? '<div style="margin-top:12px"><strong>Topics to Revise:</strong><ul class="concept-list" style="margin-top:6px">' + reviseTopics.map(function (t) { return '<li>' + esc(t) + ' (' + topicMiss[t] + ' missed)</li>'; }).join("") + '</ul></div>' : '<p style="margin-top:8px">Zero weak topics detected — strong full-syllabus command.</p>') +
                '<div class="row-wrap" style="margin-top:12px">' +
                  (missedQs.length ? '<button type="button" id="retryRevMissedBtn" class="btn btn--sm btn--primary">Retry Missed Questions (' + missedQs.length + ')</button>' : '') +
                  '<button type="button" id="shareRevCardBtn" class="btn btn--sm btn--secondary">Share Score Card</button>' +
                '</div>' +
              '</div>' +
              renderWeakDrillCalloutHtml();
            const revAutoBtn = resEl.querySelector("[data-launch-autodrill]");
            if (revAutoBtn && launchAutoDrill) {
              revAutoBtn.addEventListener("click", function () {
                launchAutoDrill();
                if (typeof activateTab === "function") activateTab("mcq", true);
              });
            }
            const shareRevBtn = document.getElementById("shareRevCardBtn");
            if (shareRevBtn && window.CS_TOOLS && window.CS_TOOLS.shareStudyCard) {
              shareRevBtn.addEventListener("click", function () {
                window.CS_TOOLS.shareStudyCard({
                  badge: code + " REVISION TEST",
                  title: revData.title,
                  highlight: score + "/" + qs.length + " (" + pct + "%)",
                  lines: ["Duration: " + window.CS.formatDuration(elapsed)].concat(reviseTopics.slice(0, 4)),
                  url: location.href,
                  filename: code + "-revision-score"
                });
              });
            }
            const rBtn = document.getElementById("retryRevMissedBtn");
            if (rBtn) {
              rBtn.addEventListener("click", function () {
                customRevPool = missedQs;
                startRevisionTest(false);
              });
            }
            resEl.scrollIntoView({ behavior: "smooth" });
          }

          timerHandle = setInterval(function () {
            remaining--;
            const el = document.getElementById("revTimer");
            if (el) el.textContent = "Time left: " + window.CS.formatDuration(Math.max(0, remaining));
            if (remaining <= 0) submitRevision();
          }, 1000);

          document.getElementById("cancelRevBtn").addEventListener("click", renderRevisionIntro);
          document.getElementById("revForm").addEventListener("submit", function (e) {
            e.preventDefault();
            submitRevision();
          });
        }
        renderRevisionIntro();
      }

      const logbookPanel = document.getElementById("panel-logbook");
      function readLogbookStore() {
        const empty = { schema_version: 1, studentName: "", studentRoll: "", courses: {} };
        try {
          const raw = localStorage.getItem("cs_logbook_v1");
          if (!raw) return empty;
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object") return empty;
          return {
            schema_version: 1,
            studentName: String(parsed.studentName || ""),
            studentRoll: String(parsed.studentRoll || ""),
            courses: parsed.courses && typeof parsed.courses === "object" ? parsed.courses : {}
          };
        } catch (err) {
          if (window.CS && window.CS.reportError) window.CS.reportError("logbook:read", err);
          return empty;
        }
      }

      function saveLogbookStore(store) {
        try {
          localStorage.setItem("cs_logbook_v1", JSON.stringify(store));
          return true;
        } catch (err) {
          if (window.CS && window.CS.reportError) window.CS.reportError("logbook:save", err);
          if (window.CS && window.CS.showStorageWarning) window.CS.showStorageWarning("Could not save Lab Logbook entry to browser storage.");
          return false;
        }
      }

      function renderLabLogbook() {
        if (!logbookPanel || !unitData.isLab || !Array.isArray(unitData.experiments)) return;
        const store = readLogbookStore();
        const courseMap = store.courses[code] || {};
        const exps = unitData.experiments;
        const filledCount = exps.filter(function (ex) {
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
        logbookPanel.innerHTML =
          '<div class="stack-lg">' +
            '<div class="card">' +
              '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
                '<div class="stack" style="gap:4px">' +
                  '<div class="row-wrap"><span class="badge badge--accent mono">' + esc(code) + ' Logbook</span><span class="mono muted" style="font-size:0.875rem">' + filledCount + ' / ' + exps.length + ' experiments recorded</span></div>' +
                  '<h3>Practical Lab Logbook &amp; Record Export</h3>' +
                  '<p class="muted" style="font-size:0.9375rem">Record lab dates, observations, results, and conclusions offline. Export an A4 print-ready record sheet or CSV archive anytime.</p>' +
                '</div>' +
                '<div class="row-wrap no-print">' +
                  '<button type="button" id="printLogbookBtn" class="btn btn--sm btn--primary">Export A4 Record (Print / PDF)</button>' +
                  '<button type="button" id="exportLogbookCsvBtn" class="btn btn--sm btn--secondary">Export Observations (CSV)</button>' +
                '</div>' +
              '</div>' +
              '<div class="grid-2 no-print" style="margin-top:12px">' +
                '<div class="stack" style="gap:4px"><label for="lbStudentName" class="muted" style="font-size:0.875rem">Student Name (Print Header)</label><input id="lbStudentName" type="text" class="select-input" style="width:100%" value="' + esc(defaultName) + '" placeholder="e.g., Ananya Rao"></div>' +
                '<div class="stack" style="gap:4px"><label for="lbStudentRoll" class="muted" style="font-size:0.875rem">Roll Number (Print Header)</label><input id="lbStudentRoll" type="text" class="select-input" style="width:100%" value="' + esc(defaultRoll) + '" placeholder="e.g., 160126737001"></div>' +
              '</div>' +
            '</div>' +
            exps.map(function (ex) {
              const rec = courseMap[String(ex.no)] || {};
              const dt = rec.date || "";
              const obs = rec.observations || "";
              const res = rec.result || "";
              const conc = rec.conclusion || "";
              const hasData = !!(dt || obs.trim() || res.trim() || conc.trim());
              return '<article class="card" id="exp-log-' + esc(ex.no) + '" data-lb-exp="' + esc(ex.no) + '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
                  '<div style="display:flex;gap:10px;align-items:baseline"><span class="badge badge--accent mono">Exp ' + esc(ex.no) + '</span><h4>' + fmt(ex.title) + '</h4></div>' +
                  '<span class="badge ' + (hasData ? "badge--ok" : "badge--neutral") + '" data-lb-status="' + esc(ex.no) + '">' + (hasData ? "Saved" : "Not Recorded") + '</span>' +
                '</div>' +
                '<div class="grid-2" style="margin-top:10px">' +
                  '<div class="stack" style="gap:4px"><label for="lbDate-' + esc(ex.no) + '" class="muted" style="font-size:0.875rem">Date Performed</label><input id="lbDate-' + esc(ex.no) + '" type="date" class="select-input" style="width:100%" value="' + esc(dt || todayIso) + '"></div>' +
                  '<div class="stack" style="gap:4px"><label for="lbResult-' + esc(ex.no) + '" class="muted" style="font-size:0.875rem">Result / Measured Value</label><input id="lbResult-' + esc(ex.no) + '" type="text" class="select-input" style="width:100%" value="' + esc(res) + '" placeholder="Summary result verified"></div>' +
                '</div>' +
                '<div class="stack" style="gap:4px;margin-top:10px">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
                    '<label for="lbObs-' + esc(ex.no) + '" class="muted" style="font-size:0.875rem">Observations &amp; Readings</label>' +
                    '<button type="button" class="btn btn--sm btn--secondary no-print" data-lb-prefill="' + esc(ex.no) + '">Insert Columns Template</button>' +
                  '</div>' +
                  '<textarea id="lbObs-' + esc(ex.no) + '" class="textarea-input" style="min-height:92px" placeholder="' + esc(ex.observationTemplate || "Readings, trial values, circuit/sample measurements...") + '">' + esc(obs) + '</textarea>' +
                '</div>' +
                '<div class="stack" style="gap:4px;margin-top:10px">' +
                  '<label for="lbConc-' + esc(ex.no) + '" class="muted" style="font-size:0.875rem">Conclusion / Inference</label>' +
                  '<textarea id="lbConc-' + esc(ex.no) + '" class="textarea-input" style="min-height:72px" placeholder="Error analysis, key takeaway, or viva note...">' + esc(conc) + '</textarea>' +
                '</div>' +
                '<div class="row-wrap no-print" style="margin-top:10px">' +
                  '<button type="button" class="btn btn--sm btn--primary" data-lb-save="' + esc(ex.no) + '">Save Entry</button>' +
                '</div>' +
              '</article>';
            }).join("") +
          '</div>';

        function saveHeaderMeta() {
          const st = readLogbookStore();
          const nmEl = document.getElementById("lbStudentName");
          const rlEl = document.getElementById("lbStudentRoll");
          st.studentName = nmEl ? nmEl.value.trim() : "";
          st.studentRoll = rlEl ? rlEl.value.trim() : "";
          saveLogbookStore(st);
        }

        function saveExpEntry(expNo, notify) {
          saveHeaderMeta();
          const st = readLogbookStore();
          if (!st.courses[code]) st.courses[code] = {};
          const dEl = document.getElementById("lbDate-" + expNo);
          const rEl = document.getElementById("lbResult-" + expNo);
          const oEl = document.getElementById("lbObs-" + expNo);
          const cEl = document.getElementById("lbConc-" + expNo);
          st.courses[code][String(expNo)] = {
            date: dEl ? dEl.value : todayIso,
            observations: oEl ? oEl.value : "",
            result: rEl ? rEl.value : "",
            conclusion: cEl ? cEl.value : "",
            updatedAt: new Date().toISOString()
          };
          if (saveLogbookStore(st)) {
            const badge = logbookPanel.querySelector('[data-lb-status="' + expNo + '"]');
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

        logbookPanel.querySelectorAll("[data-lb-prefill]").forEach(function (b) {
          b.addEventListener("click", function () {
            const no = b.getAttribute("data-lb-prefill");
            const ex = exps.find(function (x) { return String(x.no) === no; });
            const oEl = document.getElementById("lbObs-" + no);
            if (oEl && ex && ex.observationTemplate) {
              oEl.value = (oEl.value ? oEl.value + "\n" : "") + ex.observationTemplate + "\nTrial 1: \nTrial 2: ";
              saveExpEntry(no, false);
            }
          });
        });

        logbookPanel.querySelectorAll("[data-lb-save]").forEach(function (b) {
          b.addEventListener("click", function () {
            saveExpEntry(b.getAttribute("data-lb-save"), true);
          });
        });

        const printBtn = document.getElementById("printLogbookBtn");
        if (printBtn) {
          printBtn.addEventListener("click", function () {
            exps.forEach(function (ex) { saveExpEntry(ex.no, false); });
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
            const rowsHtml = exps.map(function (ex) {
              const rec = map[String(ex.no)] || {};
              return '<div class="card" style="margin-bottom:14px;padding:14px">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px">' +
                  '<strong>Exp ' + esc(ex.no) + ': ' + esc(ex.title) + '</strong>' +
                  '<span class="mono">Date: ' + esc(rec.date || "________") + '</span>' +
                '</div>' +
                '<p><strong>Observations:</strong> ' + esc(rec.observations || "—") + '</p>' +
                '<p style="margin-top:4px"><strong>Result:</strong> ' + esc(rec.result || "—") + '</p>' +
                '<p style="margin-top:4px"><strong>Conclusion:</strong> ' + esc(rec.conclusion || "—") + '</p>' +
              '</div>';
            }).join("");
            host.innerHTML =
              '<div class="wrap stack" style="padding:20px">' +
                '<h1>Chaitanya Bharathi Institute of Technology · R26 Practical Record</h1>' +
                '<p class="mono">' + esc(code) + ' — ' + esc(course.title) + '</p>' +
                '<p><strong>Student Name:</strong> ' + esc(st.studentName || "____________________") + ' &nbsp;&nbsp; <strong>Roll No:</strong> ' + esc(st.studentRoll || "______________") + ' &nbsp;&nbsp; <strong>Printed:</strong> ' + esc(todayIso) + '</p>' +
                rowsHtml +
                '<p style="margin-top:24px;display:flex;justify-content:space-between"><span>Signature of Student</span><span>Signature of Lab Faculty</span></p>' +
              '</div>';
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
            exps.forEach(function (ex) { saveExpEntry(ex.no, false); });
            const st = readLogbookStore();
            const map = st.courses[code] || {};
            function qCsv(val) {
              return '"' + String(val || "").replace(/"/g, '""') + '"';
            }
            const lines = ["Course,ExpNo,Title,Date,Observations,Result,Conclusion"];
            exps.forEach(function (ex) {
              const rec = map[String(ex.no)] || {};
              lines.push([code, ex.no, ex.title, rec.date || "", rec.observations || "", rec.result || "", rec.conclusion || ""].map(qCsv).join(","));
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
      renderLabLogbook();

      const mainWrap = document.querySelector("#panel-revision") ? document.querySelector("#panel-revision").parentNode : null;
      if (mainWrap && cIdx !== -1 && !document.getElementById("coursePager")) {
        const prevC = allCourses[(cIdx - 1 + allCourses.length) % allCourses.length];
        const nextC = allCourses[(cIdx + 1) % allCourses.length];
        const pager = document.createElement("nav");
        pager.id = "coursePager";
        pager.className = "course-pager no-print";
        pager.setAttribute("aria-label", "Course pagination");
        pager.innerHTML =
          '<a class="btn btn--secondary" href="' + esc(prevC.code) + '.html">&larr; ' + esc(prevC.code) + ' ' + esc(prevC.title) + '</a>' +
          '<a class="btn btn--secondary" href="' + esc(nextC.code) + '.html">' + esc(nextC.code) + ' ' + esc(nextC.title) + ' &rarr;</a>';
        mainWrap.appendChild(pager);
      }

      const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
      let currentTabName = "overview";
      function activateTab(tabName, shouldFocus) {
        currentTabName = tabName;
        tabBtns.forEach(function (b) {
          const match = b.getAttribute("data-tab") === tabName;
          b.setAttribute("aria-selected", match ? "true" : "false");
          if (match) {
            const red = document.documentElement.getAttribute("data-reduce-motion") === "true";
            b.scrollIntoView({ inline: "center", block: "nearest", behavior: red ? "auto" : "smooth" });
          }
          const panel = document.getElementById("panel-" + b.getAttribute("data-tab"));
          if (panel) {
            panel.hidden = !match;
            if (match && shouldFocus) {
              panel.setAttribute("tabindex", "-1");
              panel.focus({ preventScroll: true });
            }
          }
        });
        recordRecentVisit(course, tabName);
      }

      tabBtns.forEach(function (btn, idx) {
        btn.addEventListener("click", function () {
          const name = btn.getAttribute("data-tab");
          activateTab(name, false);
          if (history.replaceState) history.replaceState(null, "", "#" + name);
        });
        btn.addEventListener("keydown", function (e) {
          if (e.key === "ArrowRight") {
            const next = tabBtns[(idx + 1) % tabBtns.length];
            next.focus();
            activateTab(next.getAttribute("data-tab"), false);
          } else if (e.key === "ArrowLeft") {
            const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
            prev.focus();
            activateTab(prev.getAttribute("data-tab"), false);
          }
        });
      });

      function handleDeepLink() {
        const params = new URLSearchParams(location.search);
        const wantResume = params.get("resume") === "1";
        const rawHash = (location.hash || "").replace("#", "");
        const validTabs = tabBtns.map(function (b) { return b.getAttribute("data-tab"); });
        if (!rawHash) {
          activateTab("overview", false);
        } else if (rawHash === "autodrill" && launchAutoDrill) {
          activateTab("mcq", true);
          launchAutoDrill();
        } else if (validTabs.indexOf(rawHash) !== -1) {
          activateTab(rawHash, false);
        } else {
          let targetTab = "overview";
          if (rawHash.indexOf("unit-") === 0 || rawHash.indexOf("exp-") === 0) targetTab = "units";
          else if (rawHash.indexOf("exp-log-") === 0) targetTab = "logbook";
          else if (rawHash.indexOf("qb-") === 0) targetTab = "qb";
          else if (rawHash.indexOf("mcq-") === 0) targetTab = "mcq";
          activateTab(targetTab, true);
          setTimeout(function () {
            const targetEl = document.getElementById(rawHash);
            if (targetEl) {
              targetEl.classList.add("is-targeted");
              targetEl.scrollIntoView({ block: "center" });
            }
          }, 40);
        }
        const savedPos = getResumeState(code);
        if (wantResume && savedPos) {
          activateTab(savedPos.tab || "units", false);
          setTimeout(function () {
            window.scrollTo({ top: savedPos.scrollY || 0, behavior: "auto" });
          }, 60);
        } else if (!rawHash && savedPos && savedPos.scrollY > 180 && (Date.now() - savedPos.ts) < 7 * 86400000) {
          const rHost = document.getElementById("resumeBannerHost");
          if (rHost) {
            const unitLabel = savedPos.unitId ? savedPos.unitId.replace("unit-", "Unit ") : ("#" + (savedPos.tab || "units"));
            rHost.innerHTML =
              '<div class="callout" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
                '<span>Resume where you left off (<strong>' + esc(unitLabel) + '</strong>)</span>' +
                '<div class="row-wrap">' +
                  '<button type="button" id="jumpResumeBtn" class="btn btn--sm btn--primary">Resume</button>' +
                  '<button type="button" id="dismissResumeBtn" class="btn btn--sm btn--secondary">Dismiss</button>' +
                '</div>' +
              '</div>';
            document.getElementById("jumpResumeBtn").addEventListener("click", function () {
              rHost.innerHTML = "";
              activateTab(savedPos.tab || "units", false);
              setTimeout(function () { window.scrollTo({ top: savedPos.scrollY || 0, behavior: "smooth" }); }, 40);
            });
            document.getElementById("dismissResumeBtn").addEventListener("click", function () { rHost.innerHTML = ""; });
          }
        }
      }
      handleDeepLink();
      window.addEventListener("hashchange", handleDeepLink);

      let resumeTimer = null;
      window.addEventListener("scroll", function () {
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(function () {
          let activeUnitId = "";
          if (currentTabName === "units") {
            const cards = Array.from(document.querySelectorAll('#panel-units article[id^="unit-"]'));
            for (let i = 0; i < cards.length; i++) {
              const rect = cards[i].getBoundingClientRect();
              if (rect.top <= window.innerHeight * 0.45 && rect.bottom >= 80) {
                activeUnitId = cards[i].id;
                break;
              }
            }
          }
          saveResumeState(code, currentTabName, activeUnitId, window.scrollY);
        }, 800);
      }, { passive: true });

      window.addEventListener("cs:material-read-changed", function () {
        renderUnits();
        renderResources();
      });

      if (window.CSFeatures) {
        window.CSFeatures.register({
          id: "quiz-builder",
          title: "Custom Multi-Unit Quiz Builder",
          pages: ["subject"],
          priority: 25,
          mount: function () { return !!mcqPanel; }
        });
        window.CSFeatures.register({
          id: "revision-test",
          title: "Timed Revision Test & Strict Exam Mode",
          pages: ["subject"],
          priority: 26,
          mount: function () { return !!revPanel; }
        });
        window.CSFeatures.register({
          id: "weak-topic-autodrill",
          title: "Weak-Topic Auto-Drill (<60%)",
          pages: ["subject"],
          priority: 27,
          mount: function () { return !!mcqPanel; }
        });
        window.CSFeatures.register({
          id: "simulators",
          title: "Interactive Math, C Memory, Quantum & Electronics Simulators",
          pages: ["subject"],
          priority: 28,
          mount: function () { return !!document.getElementById("simMount"); }
        });
        window.CSFeatures.register({
          id: "materials-reader",
          title: "Unit Study Materials & In-App Reader",
          pages: ["subject", "materials"],
          priority: 29,
          mount: function () { return !!resPanel; }
        });
        if (logbookPanel) {
          window.CSFeatures.register({
            id: "lab-logbook",
            title: "Practical Lab Logbook with A4 Print & CSV Export",
            pages: ["subject"],
            priority: 30,
            mount: function () { return !!logbookPanel; }
          });
        }
        if (typeof window.CSFeatures.mountAll === "function") {
          window.CSFeatures.mountAll({ page: "subject" });
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initSubject);
})();
