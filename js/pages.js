(function () {
  function initGlobalPages() {
    if (!window.CS_DATA) return;
    const esc = window.CS.escapeHtml;
    const fmt = window.CS.formatMath;
    const page = document.body.getAttribute("data-page");

    if (page === "quick-glance") {
      const sel = document.getElementById("qgCourseFilter");
      const container = document.getElementById("qgContainer");
      const printBtn = document.getElementById("qgPrintBtn");
      if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
      if (sel) {
        sel.innerHTML = '<option value="all">All 10 Semester-1 Courses</option>' +
          window.CS_DATA.courses.courses.map(function (c) {
            return '<option value="' + esc(c.code) + '">' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
          }).join("");
        sel.addEventListener("change", renderQg);
      }
      function renderQg() {
        const filter = sel ? sel.value : "all";
        const list = window.CS_DATA.courses.courses.filter(function (c) { return filter === "all" || c.code === filter; });
        container.innerHTML = list.map(function (c) {
          const uData = window.CS_DATA.units[c.code];
          return '<section class="card" style="margin-bottom:24px">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid var(--line);padding-bottom:12px">' +
              '<div><span class="mono badge badge--accent">' + esc(c.code) + '</span> <h2 style="display:inline;margin-left:8px;font-size:1.35rem">' + esc(c.title) + '</h2></div>' +
              '<a class="btn btn--sm btn--secondary no-print" href="' + esc(c.code) + '.html">Open full subject</a>' +
            '</div>' +
            '<div class="grid-2" style="margin-top:8px">' +
              uData.units.map(function (u) {
                return '<div class="glance-box"><h4>' + esc(u.title) + '</h4><ul>' + u.quickGlance.map(function (g) { return '<li>' + fmt(g, c.code) + '</li>'; }).join("") + '</ul></div>';
              }).join("") +
            '</div>' +
          '</section>';
        }).join("");
      }
      renderQg();
    }

    if (page === "pyq") {
      const pyq = window.CS_DATA.pyq;
      const subjSel = document.getElementById("pyqSubjectFilter");
      const yearSel = document.getElementById("pyqYearFilter");
      const officialGrid = document.getElementById("officialPyqGrid");
      const sampleGrid = document.getElementById("samplePyqGrid");

      const years = Array.from(new Set(pyq.officialPapers.map(function (p) { return p.year; }))).sort().reverse();
      if (subjSel) {
        subjSel.innerHTML = '<option value="all">All Subjects</option>' +
          window.CS_DATA.courses.courses.filter(function (c) { return c.type === "Theory"; }).map(function (c) {
            return '<option value="' + esc(c.code) + '">' + esc(c.code) + ' — ' + esc(c.title) + '</option>';
          }).join("");
        subjSel.addEventListener("change", renderPyq);
      }
      if (yearSel) {
        yearSel.innerHTML = '<option value="all">All Years</option>' + years.map(function (y) { return '<option value="' + esc(y) + '">' + esc(y) + '</option>'; }).join("");
        yearSel.addEventListener("change", renderPyq);
      }

      function renderPyq() {
        const sVal = subjSel ? subjSel.value : "all";
        const yVal = yearSel ? yearSel.value : "all";
        const off = pyq.officialPapers.filter(function (p) {
          return (sVal === "all" || p.course === sVal) && (yVal === "all" || p.year === yVal);
        });
        if (officialGrid) {
          if (!off.length) {
            officialGrid.innerHTML = '<div class="callout callout--warn"><strong>No official PYQs found for this filter.</strong> Upload official PYQs into <code>pyq/&lt;COURSE_CODE&gt;/</code> and register them in <code>data/pyq/index.json</code>.</div>';
          } else {
            officialGrid.innerHTML = off.map(function (p) {
              return '<a class="card" href="../' + esc(p.file) + '" target="_blank" rel="noopener">' +
                '<div style="display:flex;justify-content:space-between;gap:8px">' +
                  '<span class="mono badge badge--ok">' + esc(p.course) + '</span>' +
                  '<span class="badge badge--neutral">' + esc(p.regulation) + ' · ' + esc(p.session) + '</span>' +
                '</div>' +
                '<h3>' + esc(p.title) + '</h3>' +
                '<p class="muted" style="font-size:0.875rem">Legacy code: ' + esc(p.legacyCode) + ' · ' + esc(p.mappedUnits) + '</p>' +
                '<span style="color:var(--action);font-weight:500;font-size:0.875rem;margin-top:auto">Open official PDF</span>' +
              '</a>';
            }).join("");
          }
        }
        if (sampleGrid) {
          const sam = pyq.samplePapers.filter(function (s) { return sVal === "all" || s.course === sVal; });
          sampleGrid.innerHTML = sam.map(function (s) {
            return '<article class="card" id="' + esc(s.id) + '">' +
              '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px">' +
                '<span class="mono badge badge--warn">' + esc(s.course) + '</span>' +
                '<span class="badge badge--warn">' + esc(s.label) + '</span>' +
              '</div>' +
              '<h3>' + esc(s.title) + '</h3>' +
              '<p class="muted" style="font-size:0.875rem">Duration: ' + esc(s.duration) + ' · Max Marks: ' + esc(s.maxMarks) + '</p>' +
              '<div><strong>Part A (Short Answer):</strong><ol class="concept-list" style="margin-top:6px">' + s.partA.map(function (q) { return '<li>' + fmt(q, s.course) + '</li>'; }).join("") + '</ol></div>' +
              '<div><strong>Part B (Long Answer / Numericals):</strong><ol class="concept-list" style="margin-top:6px">' + s.partB.map(function (q) { return '<li>' + fmt(q, s.course) + '</li>'; }).join("") + '</ol></div>' +
            '</article>';
          }).join("");
        }
      }
      renderPyq();
    }

    if (page === "progress") {
      function renderProgress() {
        const p = window.CS.getProgress();
        const courses = window.CS_DATA.courses.courses;
        let totalUnits = 0;
        let doneUnits = 0;
        courses.forEach(function (c) {
          const comp = window.CS.getCourseCompletion(c.code);
          totalUnits += comp.total;
          doneUnits += comp.done;
        });
        const overallPct = totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0;
        const avgQuiz = p.quizAttempts.length ? Math.round(p.quizAttempts.reduce(function (a, b) { return a + b.pct; }, 0) / p.quizAttempts.length) : 0;

        document.getElementById("progSummary").innerHTML =
          '<div class="card"><div class="stat-val">' + overallPct + '%</div><div class="stat-label">Overall Unit Completion (' + doneUnits + '/' + totalUnits + ')</div></div>' +
          '<div class="card"><div class="stat-val">' + p.quizAttempts.length + '</div><div class="stat-label">Unit MCQ Quizzes Taken</div></div>' +
          '<div class="card"><div class="stat-val">' + avgQuiz + '%</div><div class="stat-label">Average MCQ Score</div></div>' +
          '<div class="card"><div class="stat-val">' + p.revisionAttempts.length + '</div><div class="stat-label">Timed Revision Tests</div></div>';

        document.getElementById("progCourses").innerHTML = courses.map(function (c) {
          const comp = window.CS.getCourseCompletion(c.code);
          return '<a class="card" href="' + esc(c.code) + '.html">' +
            '<div style="display:flex;justify-content:space-between;gap:8px"><span class="mono badge badge--accent">' + esc(c.code) + '</span><span class="mono">' + comp.done + '/' + comp.total + ' (' + comp.pct + '%)</span></div>' +
            '<h3>' + esc(c.title) + '</h3>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + comp.pct + '%"></div></div>' +
          '</a>';
        }).join("");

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
          : '<p class="muted">No weak topics recorded yet. Take an MCQ quiz or Revision Test in any subject to build your revision radar.</p>';

        const historyEl = document.getElementById("progHistory");
        const combined = p.quizAttempts.map(function (a) {
          return { kind: "Unit " + a.unit + " Quiz", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
        }).concat(p.revisionAttempts.map(function (a) {
          return { kind: "Revision Test", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
        })).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 20);

        historyEl.innerHTML = combined.length
          ? '<div class="table-wrap"><table><thead><tr><th>Course</th><th>Activity</th><th>Score</th><th>Time</th><th>Date</th></tr></thead><tbody>' +
            combined.map(function (r) {
              return '<tr><td class="mono">' + esc(r.course) + '</td><td>' + esc(r.kind) + '</td><td class="mono">' + esc(r.score) + '</td><td class="mono">' + esc(r.time) + '</td><td class="muted">' + esc(r.date.slice(0, 10)) + '</td></tr>';
            }).join("") + '</tbody></table></div>'
          : '<p class="muted">No attempts recorded yet.</p>';
      }

      document.getElementById("exportProgBtn").addEventListener("click", function () {
        const blob = new Blob([JSON.stringify(window.CS.getProgress(), null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "chaitanya-saraswati-progress.json";
        a.click();
        URL.revokeObjectURL(url);
      });

      document.getElementById("resetProgBtn").addEventListener("click", function () {
        if (confirm("Reset all saved unit completions and quiz scores in this browser?")) {
          localStorage.removeItem(window.CS.STORAGE_KEY);
          renderProgress();
        }
      });

      renderProgress();
    }
  }

  document.addEventListener("DOMContentLoaded", initGlobalPages);
})();
