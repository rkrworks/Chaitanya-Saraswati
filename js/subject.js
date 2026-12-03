(function () {
  function initSubject() {
    if (!window.CS_DATA) return;
    const code = document.body.getAttribute("data-course");
    if (!code) return;
    const esc = window.CS.escapeHtml;
    const fmt = function (s) { return window.CS.formatMath(s, code); };
    const course = window.CS_DATA.courses.courses.find(function (c) { return c.code === code; });
    const unitData = window.CS_DATA.units[code];
    const mcqData = window.CS_DATA.mcq[code];
    const revData = window.CS_DATA.revision[code];
    if (!course || !unitData) return;

    document.title = course.code + " " + course.title + " — Chaitanya Saraswati";

    const headerEl = document.getElementById("subjectHeader");
    if (headerEl) {
      const hrs = course.type === "Theory" ? (course.L + "L Hours/Week") : ((course.P || course.D) + (course.D ? "D" : "P") + " Hours/Week");
      headerEl.innerHTML =
        '<div class="eyebrow"><span class="mono">' + esc(course.code) + '</span> · ' + esc(course.type) + ' · R26 Semester-1 (CSE / IT / CIC / CSM / CSE-IoT / AI&amp;DS)</div>' +
        '<h1>' + esc(course.title) + '</h1>' +
        '<div class="meta-row" style="margin-top:12px">' +
          '<span class="badge badge--accent mono">' + esc(course.credits) + ' Credits</span>' +
          '<span class="badge badge--neutral">' + esc(hrs) + '</span>' +
          '<span class="badge badge--neutral">CIE ' + esc(course.cie) + ' / SEE ' + esc(course.see) + '</span>' +
          '<span class="badge badge--neutral">SEE Duration: ' + esc(course.seeDuration) + '</span>' +
        '</div>' +
        (course.minExperiments ? '<div class="callout callout--ok" style="margin-top:16px"><strong>Requirement:</strong> ' + esc(course.minExperiments) + '</div>' : '') +
        (course.sourceNote ? '<div class="callout callout--warn" style="margin-top:12px"><strong>Source audit note:</strong> ' + esc(course.sourceNote) + '</div>' : '');
    }

    const overviewPanel = document.getElementById("panel-overview");
    if (overviewPanel) {
      const copoHead = '<tr><th>CO</th>' + course.copo.headers.map(function (h) { return '<th class="num">' + esc(h) + '</th>'; }).join("") + '</tr>';
      const copoRows = course.copo.rows.map(function (r) {
        return '<tr><th class="mono">' + esc(r.co) + '</th>' + r.vals.map(function (v) { return '<td class="num">' + esc(v === "" ? "—" : v) + '</td>'; }).join("") + '</tr>';
      }).join("");
      overviewPanel.innerHTML =
        '<div class="stack-lg">' +
          '<div class="grid-2">' +
            '<div class="card"><h3>Course Objectives</h3><ol class="concept-list">' + course.objectives.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ol></div>' +
            '<div class="card"><h3>Course Outcomes</h3><ul class="concept-list">' + course.outcomes.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ul></div>' +
          '</div>' +
          '<div class="card"><h3>Prerequisite</h3><p class="muted">' + esc(course.prerequisite) + '</p></div>' +
          '<div class="stack"><h3>CO–PO–PSO Articulation Matrix</h3><p class="muted" style="font-size:0.875rem">Correlation levels: 1 — Slightly, 2 — Moderately, 3 — Substantially.</p><div class="table-wrap"><table><thead>' + copoHead + '</thead><tbody>' + copoRows + '</tbody></table></div></div>' +
        '</div>';
    }

    const unitsPanel = document.getElementById("panel-units");
    function renderUnits() {
      if (!unitsPanel) return;
      let html = '<div class="stack-lg">';
      unitData.units.forEach(function (u) {
        const done = window.CS.isUnitComplete(code, u.unit);
        html += '<article class="card">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
            '<h3>' + esc(u.title) + '</h3>' +
            '<button type="button" class="btn btn--sm ' + (done ? "btn--primary" : "btn--secondary") + '" data-complete-unit="' + u.unit + '">' + (done ? "Completed" : "Mark Unit Complete") + '</button>' +
          '</div>' +
          '<p class="muted" style="font-size:0.9375rem"><strong>Syllabus topics:</strong> ' + fmt(u.syllabusTopics) + '</p>' +
          '<p class="measure">' + fmt(u.summary) + '</p>' +
          '<div><h4 style="margin-bottom:8px">Key Concepts &amp; Formulas</h4><ul class="concept-list">' + u.keyConcepts.map(function (k) { return '<li>' + fmt(k) + '</li>'; }).join("") + '</ul></div>' +
          '<div class="callout"><strong>Worked Example:</strong> ' + fmt(u.workedExample) + '</div>' +
          '<div class="glance-box"><h4>Quick Glance (Recall Points)</h4><ul>' + u.quickGlance.map(function (g) { return '<li>' + fmt(g) + '</li>'; }).join("") + '</ul></div>' +
        '</article>';
      });

      if (unitData.isLab && unitData.experiments) {
        html += '<div class="stack"><h2>Full Lab Experiment List &amp; Templates</h2>';
        unitData.experiments.forEach(function (ex) {
          html += '<article class="card">' +
            '<div style="display:flex;gap:10px;align-items:baseline"><span class="badge badge--accent mono">Exp ' + esc(ex.no) + '</span><h3>' + fmt(ex.title) + '</h3></div>' +
            '<p><strong>Procedure outline:</strong> ' + fmt(ex.procedure) + '</p>' +
            '<div><strong>Viva Questions:</strong><ul class="concept-list" style="margin-top:4px">' + ex.viva.map(function (v) { return '<li>' + fmt(v) + '</li>'; }).join("") + '</ul></div>' +
            '<div class="callout"><strong style="font-size:0.875rem">Observation / Result Table Columns:</strong> <span class="math-expr" style="font-size:0.9375rem">' + fmt(ex.observationTemplate) + '</span></div>' +
          '</article>';
        });
        html += '</div>';
      }
      html += '</div>';
      unitsPanel.innerHTML = html;

      unitsPanel.querySelectorAll("button[data-complete-unit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const uNum = Number(btn.getAttribute("data-complete-unit"));
          window.CS.toggleUnitComplete(code, uNum);
          renderUnits();
        });
      });
    }
    renderUnits();

    const resPanel = document.getElementById("panel-resources");
    if (resPanel) {
      const tb = course.textbooks.length ? '<ol class="concept-list">' + course.textbooks.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ol>' : '<p class="muted">No separate textbooks listed in R26 syllabus PDF for this course.</p>';
      const sr = course.suggestedReading.length ? '<ol class="concept-list">' + course.suggestedReading.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' : '<p class="muted">No suggested readings listed in R26 syllabus PDF.</p>';
      const ol = course.onlineResources.length ? '<ul class="concept-list">' + course.onlineResources.map(function (r) {
        return r.url ? '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + '</a></li>' : '<li>' + esc(r.label) + '</li>';
      }).join("") + '</ul>' : '<p class="muted">No online resource URLs listed in R26 syllabus PDF.</p>';
      resPanel.innerHTML = '<div class="stack-lg">' +
        '<div class="card"><h3>Text Books (R26 Syllabus)</h3>' + tb + '</div>' +
        '<div class="card"><h3>Suggested Reading</h3>' + sr + '</div>' +
        '<div class="card"><h3>Online Resources &amp; Virtual Labs</h3>' + ol + '</div>' +
      '</div>';
    }

    const qbPanel = document.getElementById("panel-qb");
    if (qbPanel) {
      const allQb = [];
      unitData.units.forEach(function (u) {
        (u.questionBank || []).forEach(function (q) { allQb.push(q); });
      });
      let qbUnit = "all";
      let qbDiff = "all";

      function renderQb() {
        const filtered = allQb.filter(function (q) {
          return (qbUnit === "all" || String(q.unit) === qbUnit) && (qbDiff === "all" || q.difficulty === qbDiff);
        });
        const unitOpts = '<option value="all">All Units / Modules</option>' + unitData.units.map(function (u) {
          return '<option value="' + u.unit + '"' + (qbUnit === String(u.unit) ? ' selected' : '') + '>Unit ' + u.unit + '</option>';
        }).join("");
        const diffOpts = ['all', 'Easy', 'Medium', 'Hard'].map(function (d) {
          return '<option value="' + d + '"' + (qbDiff === d ? ' selected' : '') + '>' + (d === 'all' ? 'All Difficulties' : d) + '</option>';
        }).join("");

        qbPanel.innerHTML =
          '<div class="filter-bar">' +
            '<label for="qbUnitSel" class="muted">Unit:</label><select id="qbUnitSel" class="select-input">' + unitOpts + '</select>' +
            '<label for="qbDiffSel" class="muted">Difficulty:</label><select id="qbDiffSel" class="select-input">' + diffOpts + '</select>' +
            '<span class="muted mono" style="font-size:0.875rem">' + filtered.length + ' questions</span>' +
          '</div>' +
          '<div class="stack">' +
            filtered.map(function (q) {
              const dBadge = q.difficulty === "Hard" ? "badge--err" : (q.difficulty === "Medium" ? "badge--warn" : "badge--ok");
              return '<article class="card">' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
                  '<span class="mono badge badge--neutral">' + esc(q.id) + '</span>' +
                  '<span class="badge badge--accent">Unit ' + esc(q.unit) + ' · ' + esc(q.type) + '</span>' +
                  '<span class="badge ' + dBadge + '">' + esc(q.difficulty) + '</span>' +
                  '<span class="badge badge--neutral">source: ' + esc(q.source) + '</span>' +
                '</div>' +
                '<p style="font-weight:500">' + fmt(q.question) + '</p>' +
                '<details><summary style="cursor:pointer;color:var(--action);font-weight:500">Show key approach / answer hint</summary><p class="muted" style="margin-top:8px">' + fmt(q.hint) + '</p></details>' +
              '</article>';
            }).join("") +
          '</div>';

        document.getElementById("qbUnitSel").addEventListener("change", function (e) { qbUnit = e.target.value; renderQb(); });
        document.getElementById("qbDiffSel").addEventListener("change", function (e) { qbDiff = e.target.value; renderQb(); });
      }
      renderQb();
    }

    const mcqPanel = document.getElementById("panel-mcq");
    if (mcqPanel && mcqData) {
      let selectedUnit = String(unitData.units[0].unit);
      let quizStart = Date.now();

      function renderQuiz() {
        const qs = mcqData.questions.filter(function (q) { return String(q.unit) === selectedUnit; });
        quizStart = Date.now();
        const unitButtons = unitData.units.map(function (u) {
          const active = String(u.unit) === selectedUnit;
          return '<button type="button" class="btn btn--sm ' + (active ? "btn--primary" : "btn--secondary") + '" data-q-unit="' + u.unit + '">Unit ' + u.unit + '</button>';
        }).join("");

        mcqPanel.innerHTML =
          '<div class="filter-bar">' + unitButtons + '<span class="muted mono" style="font-size:0.875rem">' + qs.length + ' MCQs</span></div>' +
          '<form id="mcqForm">' +
            qs.map(function (q, idx) {
              return '<div class="quiz-card" data-qid="' + esc(q.id) + '">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:8px">' +
                  '<span class="mono muted" style="font-size:0.8125rem">Q' + (idx + 1) + ' · ' + esc(q.topic) + '</span>' +
                  '<span class="badge badge--neutral">' + esc(q.difficulty) + '</span>' +
                '</div>' +
                '<p style="font-weight:500">' + fmt(q.question) + '</p>' +
                '<div class="quiz-options">' +
                  q.options.map(function (opt, oi) {
                    return '<label class="quiz-opt"><input type="radio" name="q_' + idx + '" value="' + oi + '"><span>' + fmt(opt) + '</span></label>';
                  }).join("") +
                '</div>' +
                '<div class="quiz-exp" hidden></div>' +
              '</div>';
            }).join("") +
            '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px">' +
              '<button type="submit" class="btn btn--primary">Submit Quiz</button>' +
              '<button type="button" id="resetQuizBtn" class="btn btn--secondary">Reset</button>' +
            '</div>' +
          '</form>' +
          '<div id="mcqResult" style="margin-top:24px"></div>';

        mcqPanel.querySelectorAll("button[data-q-unit]").forEach(function (b) {
          b.addEventListener("click", function () {
            selectedUnit = b.getAttribute("data-q-unit");
            renderQuiz();
          });
        });

        document.getElementById("resetQuizBtn").addEventListener("click", renderQuiz);

        document.getElementById("mcqForm").addEventListener("submit", function (e) {
          e.preventDefault();
          const elapsed = Math.max(1, Math.round((Date.now() - quizStart) / 1000));
          let score = 0;
          const wrongList = [];
          qs.forEach(function (q, idx) {
            const card = mcqPanel.querySelector('[data-qid="' + q.id + '"]');
            const checked = card.querySelector('input[name="q_' + idx + '"]:checked');
            const chosen = checked ? Number(checked.value) : -1;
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
              expEl.innerHTML = '<strong style="color:var(--ok)">Correct.</strong> ' + fmt(q.explanation);
            } else {
              wrongList.push(q);
              expEl.innerHTML = '<strong style="color:var(--err)">Incorrect.</strong> Correct answer: <strong>' + fmt(q.options[q.answer]) + '</strong>. ' + fmt(q.explanation);
            }
          });
          const pct = Math.round((score / qs.length) * 100);
          window.CS.recordQuizAttempt({
            course: code,
            unit: Number(selectedUnit),
            score: score,
            total: qs.length,
            pct: pct,
            seconds: elapsed,
            wrongTopics: Array.from(new Set(wrongList.map(function (w) { return w.topic; }))),
            date: new Date().toISOString()
          });
          const resEl = document.getElementById("mcqResult");
          resEl.innerHTML =
            '<div class="callout ' + (pct >= 70 ? "callout--ok" : "callout--warn") + '">' +
              '<h3>Score: ' + score + ' / ' + qs.length + ' (' + pct + '%) · Time: ' + window.CS.formatDuration(elapsed) + '</h3>' +
              (wrongList.length ? '<p style="margin-top:8px">Review ' + wrongList.length + ' missed question(s) highlighted in red above. Saved to your Progress Dashboard.</p>' : '<p style="margin-top:8px">All answers correct. Saved to your Progress Dashboard.</p>') +
            '</div>';
          resEl.scrollIntoView({ behavior: "smooth" });
        });
      }
      renderQuiz();
    }

    const revPanel = document.getElementById("panel-revision");
    if (revPanel && revData) {
      let timerHandle = null;
      function renderRevisionIntro() {
        if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
        revPanel.innerHTML =
          '<div class="card">' +
            '<h3>' + esc(revData.title) + '</h3>' +
            '<p class="muted measure">Mixed timed test drawing ' + revData.questions.length + ' questions across all units of ' + esc(course.code) + '. Duration: ' + revData.durationMinutes + ' minutes. Upon submission, you receive a score report and a prioritized "Topics to Revise" list.</p>' +
            '<div><button type="button" id="startRevBtn" class="btn btn--primary">Start Timed Revision Test</button></div>' +
          '</div>';
        document.getElementById("startRevBtn").addEventListener("click", startRevisionTest);
      }

      function startRevisionTest() {
        const qs = revData.questions;
        let remaining = revData.durationMinutes * 60;
        const startTs = Date.now();
        revPanel.innerHTML =
          '<div class="filter-bar" style="justify-content:space-between">' +
            '<strong>' + esc(revData.title) + ' (' + qs.length + ' Questions)</strong>' +
            '<span id="revTimer" class="badge badge--accent mono" style="font-size:1rem">Time left: ' + window.CS.formatDuration(remaining) + '</span>' +
          '</div>' +
          '<form id="revForm">' +
            qs.map(function (q, idx) {
              return '<div class="quiz-card" data-rqid="' + esc(q.id) + '">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:8px">' +
                  '<span class="mono muted" style="font-size:0.8125rem">Q' + (idx + 1) + ' · Unit ' + q.unit + ' · ' + esc(q.topic) + '</span>' +
                  '<span class="badge badge--neutral">' + esc(q.difficulty) + '</span>' +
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
            '<div style="display:flex;gap:12px;flex-wrap:wrap">' +
              '<button type="submit" class="btn btn--primary">Submit Revision Test</button>' +
              '<button type="button" id="cancelRevBtn" class="btn btn--secondary">Restart</button>' +
            '</div>' +
          '</form>' +
          '<div id="revResult" style="margin-top:24px"></div>';

        function submitRevision() {
          if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
          const elapsed = Math.max(1, Math.round((Date.now() - startTs) / 1000));
          let score = 0;
          const topicMiss = {};
          qs.forEach(function (q, idx) {
            const card = revPanel.querySelector('[data-rqid="' + q.id + '"]');
            const checked = card.querySelector('input[name="rq_' + idx + '"]:checked');
            const chosen = checked ? Number(checked.value) : -1;
            card.querySelectorAll(".quiz-opt").forEach(function (l, oi) {
              l.classList.remove("is-correct", "is-wrong");
              if (oi === q.answer) l.classList.add("is-correct");
              else if (oi === chosen) l.classList.add("is-wrong");
            });
            const expEl = card.querySelector(".quiz-exp");
            expEl.hidden = false;
            if (chosen === q.answer) {
              score++;
              expEl.innerHTML = '<strong style="color:var(--ok)">Correct.</strong> ' + fmt(q.explanation);
            } else {
              const key = "Unit " + q.unit + ": " + q.topic;
              topicMiss[key] = (topicMiss[key] || 0) + 1;
              expEl.innerHTML = '<strong style="color:var(--err)">Incorrect.</strong> Correct: <strong>' + fmt(q.options[q.answer]) + '</strong>. ' + fmt(q.explanation);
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
            weakTopics: reviseTopics,
            date: new Date().toISOString()
          });
          const resEl = document.getElementById("revResult");
          resEl.innerHTML =
            '<div class="callout ' + (pct >= 70 ? "callout--ok" : "callout--warn") + '">' +
              '<h3>Revision Test Score: ' + score + ' / ' + qs.length + ' (' + pct + '%) · Time: ' + window.CS.formatDuration(elapsed) + '</h3>' +
              (reviseTopics.length ? '<div style="margin-top:12px"><strong>Topics to Revise:</strong><ul class="concept-list" style="margin-top:6px">' + reviseTopics.map(function (t) { return '<li>' + esc(t) + ' (' + topicMiss[t] + ' missed)</li>'; }).join("") + '</ul></div>' : '<p style="margin-top:8px">Zero weak topics detected — strong full-syllabus command.</p>') +
            '</div>';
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

    const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
    function activateTab(tabName) {
      tabBtns.forEach(function (b) {
        const match = b.getAttribute("data-tab") === tabName;
        b.setAttribute("aria-selected", match ? "true" : "false");
        const panel = document.getElementById("panel-" + b.getAttribute("data-tab"));
        if (panel) panel.hidden = !match;
      });
    }

    tabBtns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        const name = btn.getAttribute("data-tab");
        activateTab(name);
        if (history.replaceState) history.replaceState(null, "", "#" + name);
      });
      btn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") {
          const next = tabBtns[(idx + 1) % tabBtns.length];
          next.focus();
          activateTab(next.getAttribute("data-tab"));
        } else if (e.key === "ArrowLeft") {
          const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
          prev.focus();
          activateTab(prev.getAttribute("data-tab"));
        }
      });
    });

    const hashTab = (location.hash || "").replace("#", "");
    const validTabs = tabBtns.map(function (b) { return b.getAttribute("data-tab"); });
    activateTab(validTabs.indexOf(hashTab) !== -1 ? hashTab : "overview");
  }

  document.addEventListener("DOMContentLoaded", initSubject);
})();
