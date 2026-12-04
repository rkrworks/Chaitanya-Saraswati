(function () {
  function initHome() {
    window.CS.whenReady(function (data) {
      if (!data || !data.courses) return;
      const esc = window.CS.escapeHtml;
      let activeBranch = window.CS.getProgress().selectedBranch || "IT";

      const branchGrid = document.getElementById("branchGrid");
      const branchBanner = document.getElementById("branchBanner");
      const theoryGrid = document.getElementById("theoryGrid");
      const practicalGrid = document.getElementById("practicalGrid");
      const pyqPreview = document.getElementById("homePyqGrid");
      const searchInput = document.getElementById("globalSearch");
      const searchResults = document.getElementById("searchResults");

      function renderContinueStrip() {
        const host = document.getElementById("homeWidgetsHost");
        if (!host) return;
        const p = window.CS.getProgress();
        const recent = p.recentHistory || [];
        const streak = p.streak || { current: 0, longest: 0, dailyGoal: 2, dailyLog: {} };
        const todayKey = new Date().toISOString().slice(0, 10);
        const todayCount = (streak.dailyLog && streak.dailyLog[todayKey]) || 0;
        const examEntries = Object.keys(p.examDates || {}).filter(function (k) { return p.examDates[k]; }).map(function (code) {
          const days = Math.ceil((Date.parse(p.examDates[code]) - Date.now()) / 86400000);
          return { code: code, date: p.examDates[code], days: days };
        }).sort(function (a, b) { return a.days - b.days; });

        let resumeBtnHtml = "";
        try {
          const rRaw = localStorage.getItem("cs_resume_reading_v1");
          if (rRaw) {
            const rObj = JSON.parse(rRaw);
            if (rObj && rObj.course && (Date.now() - rObj.ts) < 7 * 86400000) {
              const rLbl = rObj.unitId ? rObj.unitId.replace("unit-", "Unit ") : ("#" + (rObj.tab || "units"));
              resumeBtnHtml = '<a class="btn btn--sm btn--primary" href="pages/' + esc(rObj.course) + '.html?resume=1">Resume ' + esc(rObj.course) + ' · ' + esc(rLbl) + '</a>';
            }
          }
        } catch (e) {}

        const recentHtml = (recent.length || resumeBtnHtml) ? (
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<h3>Continue Studying</h3>' +
              '<span class="muted" style="font-size:0.8125rem">Last ' + recent.length + ' visited</span>' +
            '</div>' +
            '<div class="row-wrap">' +
              resumeBtnHtml +
              recent.map(function (r) {
                return '<a class="btn btn--sm btn--secondary" href="' + esc(r.href) + '">' + esc(r.code) + ' · #' + esc(r.tab) + '</a>';
              }).join("") +
            '</div>' +
          '</div>'
        ) : "";

        const countdownHtml =
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<h3>Study Streak &amp; Exam Countdown</h3>' +
              '<span class="badge badge--accent mono">Streak: ' + (streak.current || 0) + 'd (Best: ' + (streak.longest || 0) + 'd) · Today: ' + todayCount + '/' + (streak.dailyGoal || 2) + '</span>' +
            '</div>' +
            (examEntries.length ? '<div class="row-wrap">' + examEntries.map(function (ex) {
              const cls = ex.days <= 7 ? "badge--err" : (ex.days <= 21 ? "badge--warn" : "badge--ok");
              const lbl = ex.days < 0 ? "Past" : (ex.days === 0 ? "Today" : ex.days + "d left");
              return '<span class="badge ' + cls + ' mono">' + esc(ex.code) + ': ' + lbl + '</span>';
            }).join("") + '</div>' : '<p class="muted" style="font-size:0.875rem">Add Cycle Test / SEE exam dates below to see live countdown badges.</p>') +
            '<form id="examDateForm" class="row-wrap">' +
              '<label for="examCourseSel" class="sr-only">Exam course</label>' +
              '<select id="examCourseSel" class="select-input">' +
                data.courses.courses.map(function (c) { return '<option value="' + esc(c.code) + '">' + esc(c.code) + '</option>'; }).join("") +
              '</select>' +
              '<label for="examDateInput" class="sr-only">Exam date</label>' +
              '<input id="examDateInput" type="date" class="select-input">' +
              '<button type="submit" class="btn btn--sm btn--primary">Save Date</button>' +
              '<button type="button" id="clearExamDateBtn" class="btn btn--sm btn--secondary">Clear</button>' +
            '</form>' +
          '</div>';

        host.innerHTML = (recentHtml ? '<div class="grid-2">' + recentHtml + countdownHtml + '</div>' : countdownHtml);

        const exForm = document.getElementById("examDateForm");
        if (exForm) {
          exForm.addEventListener("submit", function (e) {
            e.preventDefault();
            const c = document.getElementById("examCourseSel").value;
            const d = document.getElementById("examDateInput").value;
            if (!d) return;
            const pr = window.CS.getProgress();
            pr.examDates[c] = d;
            window.CS.saveProgress(pr);
            window.CS.toast("Saved exam date for " + c);
            renderContinueStrip();
          });
        }
        const clrBtn = document.getElementById("clearExamDateBtn");
        if (clrBtn) {
          clrBtn.addEventListener("click", function () {
            const c = document.getElementById("examCourseSel").value;
            const pr = window.CS.getProgress();
            delete pr.examDates[c];
            window.CS.saveProgress(pr);
            window.CS.toast("Cleared exam date for " + c);
            renderContinueStrip();
          });
        }
      }

      function renderBranches() {
        if (!branchGrid) return;
        branchGrid.innerHTML = data.courses.branches.map(function (b) {
          const isSelected = b.id === activeBranch;
          const badgeClass = b.status === "loaded" ? "badge--ok" : "badge--warn";
          return '<button type="button" class="card ' + (isSelected ? "is-selected" : "") + '" data-branch="' + esc(b.id) + '" aria-pressed="' + (isSelected ? "true" : "false") + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%">' +
              '<span class="mono" style="font-size:1.125rem;font-weight:600">' + esc(b.short) + '</span>' +
              '<span class="badge ' + badgeClass + '">' + esc(b.statusLabel) + '</span>' +
            '</div>' +
            '<p style="font-weight:500">' + esc(b.name) + '</p>' +
            '<p class="muted" style="font-size:0.875rem">Open Semester-1 course list</p>' +
          '</button>';
        }).join("");

        branchGrid.querySelectorAll("button[data-branch]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            activeBranch = btn.getAttribute("data-branch");
            const p = window.CS.getProgress();
            p.selectedBranch = activeBranch;
            window.CS.saveProgress(p);
            renderBranches();
            renderCourses();
            const target = document.getElementById("courses");
            if (target) target.scrollIntoView({ behavior: "smooth" });
          });
        });

        const cmpHost = document.getElementById("branchComparisonHost");
        if (cmpHost) {
          const branches = data.courses.branches;
          const rows = data.courses.courses.map(function (c) {
            return '<tr><th scope="row" class="mono">' + esc(c.code) + '</th><td>' + esc(c.title) + '</td>' +
              branches.map(function (b) {
                const ok = b.status === "loaded" && c.branches.indexOf(b.id) !== -1;
                return '<td class="num">' + (ok ? "Loaded" : "[Scheme pending upload]") + '</td>';
              }).join("") +
            '</tr>';
          }).join("");
          cmpHost.innerHTML =
            '<details class="card">' +
              '<summary style="cursor:pointer;font-weight:600">Branch Syllabus Comparison Matrix (CSE / IT / CIC / CSM / CSE-IoT / AI&amp;DS)</summary>' +
              '<div class="table-wrap" style="margin-top:12px"><table><caption>R26 Semester-1 Branch Course Mapping</caption><thead><tr><th scope="col">Code</th><th scope="col">Course</th>' +
                branches.map(function (b) { return '<th scope="col" class="num">' + esc(b.short) + '</th>'; }).join("") +
              '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
            '</details>';
        }
      }

      function courseCardHtml(c) {
        const comp = window.CS.getCourseCompletion(c.code);
        const ready = window.CS.getCourseReadiness(c.code);
        const hrs = c.type === "Theory" ? (c.L + "L hrs/wk") : ((c.P || c.D) + (c.D ? "D" : "P") + " hrs/wk");
        return '<a class="card" href="pages/' + esc(c.code) + '.html">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<span class="mono badge badge--accent">' + esc(c.code) + '</span>' +
            '<span class="badge ' + (ready.score >= 70 ? "badge--ok" : "badge--neutral") + ' mono">Ready ' + ready.score + '%</span>' +
            '<span class="mono muted" style="font-size:0.875rem">' + esc(c.credits) + ' cr</span>' +
          '</div>' +
          '<h3>' + esc(c.title) + '</h3>' +
          '<div class="meta-row">' +
            '<span>' + esc(hrs) + '</span>' +
            '<span>CIE ' + esc(c.cie) + ' / SEE ' + esc(c.see) + '</span>' +
          '</div>' +
          '<div style="margin-top:auto;padding-top:8px">' +
            '<div style="display:flex;justify-content:space-between;font-size:0.8125rem;margin-bottom:4px">' +
              '<span class="muted">Units</span>' +
              '<span class="mono">' + comp.done + '/' + comp.total + ' (' + comp.pct + '%)</span>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + comp.pct + '%"></div></div>' +
          '</div>' +
        '</a>';
      }

      function renderCourses() {
        const bObj = data.courses.branches.find(function (b) { return b.id === activeBranch; }) || data.courses.branches[0];
        if (branchBanner) {
          const cls = bObj.status === "loaded" ? "callout callout--ok" : "callout callout--warn";
          branchBanner.className = cls;
          branchBanner.innerHTML = '<strong>' + esc(bObj.name) + ' (' + esc(bObj.short) + ') — ' + esc(bObj.statusLabel) + '</strong><p style="margin-top:4px;font-size:0.9375rem">' + esc(bObj.note) + '</p>';
        }
        const list = data.courses.courses;
        if (theoryGrid) theoryGrid.innerHTML = list.filter(function (c) { return c.type === "Theory"; }).map(courseCardHtml).join("");
        if (practicalGrid) practicalGrid.innerHTML = list.filter(function (c) { return c.type === "Practical"; }).map(courseCardHtml).join("");
      }

      function renderPyqPreview() {
        if (!pyqPreview || !data.pyq) return;
        const official = data.pyq.officialPapers.slice(0, 4);
        const samples = data.pyq.samplePapers.slice(0, 2);
        const cards = official.map(function (p) {
          return '<a class="card" href="' + esc(p.file) + '" target="_blank" rel="noopener">' +
            '<div style="display:flex;justify-content:space-between;gap:8px">' +
              '<span class="mono badge badge--ok">' + esc(p.course) + '</span>' +
              '<span class="badge badge--neutral">' + esc(p.regulation) + ' · ' + esc(p.session) + '</span>' +
            '</div>' +
            '<h3>' + esc(p.title) + '</h3>' +
            '<p class="muted" style="font-size:0.875rem">Legacy code ' + esc(p.legacyCode) + ' · ' + esc(p.mappedUnits) + '</p>' +
          '</a>';
        }).concat(samples.map(function (s) {
          return '<a class="card" href="pages/pyq.html#' + esc(s.id) + '">' +
            '<div style="display:flex;justify-content:space-between;gap:8px">' +
              '<span class="mono badge badge--warn">' + esc(s.course) + '</span>' +
              '<span class="badge badge--warn">Sample (not official PYQ)</span>' +
            '</div>' +
            '<h3>' + esc(s.title) + '</h3>' +
            '<p class="muted" style="font-size:0.875rem">' + esc(s.label) + '</p>' +
          '</a>';
        }));
        pyqPreview.innerHTML = cards.join("");
      }

      if (searchInput && searchResults) {
        let debTimer = null;
        searchInput.addEventListener("focus", function () { window.CS.ensureSearchIndex(); }, { passive: true });
        searchInput.addEventListener("input", function () {
          clearTimeout(debTimer);
          debTimer = setTimeout(function () {
            const rawQ = searchInput.value.trim();
            if (rawQ.length < 2) {
              searchResults.classList.remove("active");
              searchResults.innerHTML = "";
              return;
            }
            window.CS.ensureSearchIndex().then(function (index) {
              const scored = [];
              for (let i = 0; i < index.length; i++) {
                const sc = window.CS.fuzzyScore(index[i].x, rawQ);
                if (sc > 0) scored.push({ item: index[i], score: sc });
              }
              scored.sort(function (a, b) { return b.score - a.score; });
              const hits = scored.slice(0, 14);
              window.CS.announce(hits.length + " search results found.");
              if (!hits.length) {
                searchResults.innerHTML = '<div class="search-hit"><span class="muted">No matching courses, units, MCQs, or PYQs found for "' + esc(rawQ) + '".</span></div>';
              } else {
                searchResults.innerHTML = hits.map(function (row) {
                  const h = row.item;
                  const title = h.t.length > 95 ? h.t.slice(0, 95) + "..." : h.t;
                  return '<a class="search-hit" href="' + esc(h.h) + '">' +
                    '<span><strong>' + esc(h.c) + '</strong> · ' + window.CS.highlightMatch(title, rawQ) + '</span>' +
                    '<span class="badge badge--neutral">' + esc(h.k) + '</span>' +
                  '</a>';
                }).join("");
              }
              searchResults.classList.add("active");
            });
          }, 120);
        });
      }

      function getTodayKey() {
        const d = new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      }

      function seededRand(seedStr) {
        let h = 2166136261;
        for (let i = 0; i < seedStr.length; i++) {
          h ^= seedStr.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return function () {
          h += 0x6D2B79F5;
          let t = Math.imul(h ^ (h >>> 15), 1 | h);
          t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function renderDaily5() {
        const host = document.getElementById("daily5Host");
        if (!host) return;
        const today = getTodayKey();
        const theoryCodes = ["26MTC01", "26PYC01", "26CSC01", "26EGC01", "26ECC40"];
        Promise.all(theoryCodes.map(function (c) { return window.CS.ensureMcqLoaded(c); })).then(function (pools) {
          const rand = seededRand("CS-DAILY5-" + today);
          const dailyQs = [];
          pools.forEach(function (pool, idx) {
            const list = (pool && pool.questions) || [];
            if (!list.length) return;
            const pick = list[Math.floor(rand() * list.length)];
            dailyQs.push(Object.assign({ course: theoryCodes[idx] }, pick));
          });
          if (!dailyQs.length) return;

          const p = window.CS.getProgress();
          const saved = p.daily5 && p.daily5[today];
          let html =
            '<div class="card">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
                '<div>' +
                  '<div class="eyebrow" style="margin-bottom:2px">Synced Calendar Seed · ' + esc(today) + '</div>' +
                  '<h3>Daily 5 Cross-Subject Micro-Challenge</h3>' +
                '</div>' +
                '<span class="badge badge--accent mono">5 Theory Subjects</span>' +
              '</div>';

          if (saved) {
            html +=
              '<div class="callout callout--ok">' +
                '<strong>Today\'s Daily 5 Completed: ' + saved.score + ' / ' + saved.total + ' ' + esc(saved.squares) + '</strong>' +
                '<div class="row-wrap" style="margin-top:10px">' +
                  '<button type="button" id="d5CopyShareBtn" class="btn btn--sm btn--primary">Copy Score for WhatsApp</button>' +
                '</div>' +
              '</div>' +
            '</div>';
            host.innerHTML = html;
            document.getElementById("d5CopyShareBtn").addEventListener("click", function () {
              const msg = "Chaitanya Saraswati Daily 5 · " + today + " · " + saved.score + "/" + saved.total + " " + saved.squares;
              window.CS.copyText(msg, "Daily 5 Score");
            });
            return;
          }

          html += '<form id="daily5Form" class="stack">' +
            dailyQs.map(function (q, qi) {
              return '<div class="quiz-card" style="margin-bottom:0">' +
                '<div class="mono muted" style="font-size:0.8125rem;margin-bottom:6px">Q' + (qi + 1) + ' · ' + esc(q.course) + ' · Unit ' + q.unit + '</div>' +
                '<p style="font-weight:500">' + window.CS.formatMath(q.question, q.course) + '</p>' +
                '<div class="quiz-options">' +
                  q.options.map(function (opt, oi) {
                    return '<label class="quiz-opt"><input type="radio" name="d5_' + qi + '" value="' + oi + '"><span>' + window.CS.formatMath(opt, q.course) + '</span></label>';
                  }).join("") +
                '</div>' +
                '<div class="quiz-exp" id="d5Exp-' + qi + '" hidden></div>' +
              '</div>';
            }).join("") +
            '<div class="row-wrap"><button type="submit" class="btn btn--primary">Submit Daily 5</button></div>' +
          '</form>' +
          '<div id="daily5Result"></div></div>';
          host.innerHTML = html;

          document.getElementById("daily5Form").addEventListener("submit", function (e) {
            e.preventDefault();
            let score = 0;
            let squares = "";
            dailyQs.forEach(function (q, qi) {
              const checked = host.querySelector('input[name="d5_' + qi + '"]:checked');
              const chosen = checked ? Number(checked.value) : -1;
              const exp = document.getElementById("d5Exp-" + qi);
              const ok = chosen === q.answer;
              if (ok) {
                score++;
                squares += "\uD83D\uDFE9";
                if (exp) {
                  exp.hidden = false;
                  exp.innerHTML = '<div><strong style="color:var(--ok)">Correct.</strong> ' + window.CS.formatMath(q.explanation, q.course) + '</div>';
                }
              } else {
                squares += "\uD83D\uDFE5";
                if (window.CS.recordMistake) window.CS.recordMistake(q);
                if (exp) {
                  exp.hidden = false;
                  exp.innerHTML = '<div><strong style="color:var(--err)">Incorrect.</strong> Answer: <strong>' + window.CS.formatMath(q.options[q.answer], q.course) + '</strong>. ' + window.CS.formatMath(q.explanation, q.course) + '</div>';
                }
              }
            });
            const pr = window.CS.getProgress();
            pr.daily5[today] = { score: score, total: dailyQs.length, squares: squares, ts: new Date().toISOString() };
            pr.streak = pr.streak || { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} };
            pr.streak.dailyLog[today] = (pr.streak.dailyLog[today] || 0) + 1;
            if (pr.streak.lastDate !== today) {
              pr.streak.current = (pr.streak.current || 0) + 1;
              if (pr.streak.current > (pr.streak.longest || 0)) pr.streak.longest = pr.streak.current;
              pr.streak.lastDate = today;
            }
            window.CS.saveProgress(pr);
            const shareTxt = "Chaitanya Saraswati Daily 5 · " + today + " · " + score + "/" + dailyQs.length + " " + squares;
            document.getElementById("daily5Result").innerHTML =
              '<div class="callout callout--ok" style="margin-top:12px">' +
                '<strong>Score: ' + score + ' / ' + dailyQs.length + ' ' + esc(squares) + ' (Daily streak credited!)</strong>' +
                '<div class="row-wrap" style="margin-top:10px">' +
                  '<button type="button" id="d5ShareLiveBtn" class="btn btn--sm btn--primary">Copy Score for WhatsApp</button>' +
                '</div>' +
              '</div>';
            document.getElementById("d5ShareLiveBtn").addEventListener("click", function () {
              window.CS.copyText(shareTxt, "Daily 5 Score");
            });
            renderContinueStrip();
          });
        }).catch(function () {});
      }

      function renderDownloadStrip() {
        const host = document.getElementById("homeDownloadStrip");
        if (!host) return;
        const os = window.CSPlatform && window.CSPlatform.getOS ? window.CSPlatform.getOS() : "web";
        const labels = {
          windows: { title: "Windows PC App (.exe / .msi)", btn: "Get Windows Installer" },
          macos: { title: "macOS Universal App (.dmg)", btn: "Get macOS App" },
          linux: { title: "Linux App (.AppImage / .deb / .rpm)", btn: "Get Linux Package" },
          android: { title: "Android App (.apk & Play Store)", btn: "Get Android App" },
          ios: { title: "iOS & iPadOS App + Safari Offline", btn: "Get iOS / PWA Guide" },
          web: { title: "Desktop & Mobile Native Apps", btn: "Download PC & Mobile Apps" }
        };
        const rec = labels[os] || labels.web;
        host.innerHTML =
          '<div class="download-strip">' +
            '<div class="stack" style="gap:4px">' +
              '<div class="row-wrap"><span class="badge badge--accent">' + esc(rec.title) + '</span><span class="muted" style="font-size:0.875rem">Windows · macOS · Linux · Android · iOS</span></div>' +
              '<strong>Study 100% offline anywhere with all 10 courses, 400 MCQs, and 183 files.</strong>' +
            '</div>' +
            '<div class="os-pill-row">' +
              '<a class="btn btn--primary" href="pages/downloads.html">' + esc(rec.btn) + '</a>' +
              '<a class="btn btn--secondary" href="pages/quick-glance.html">Open Quick Glance</a>' +
            '</div>' +
          '</div>';
      }

      renderDownloadStrip();
      renderDaily5();
      renderContinueStrip();
      renderBranches();
      renderCourses();
      renderPyqPreview();

      window.addEventListener("cs:storage-sync", function () {
        renderContinueStrip();
        renderCourses();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", initHome);
})();
