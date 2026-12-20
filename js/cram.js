(function () {
  function initCramPage() {
    window.CS.whenReady(function (data) {
      const mount = document.getElementById("cramMount");
      if (!mount || !data || !data.courses) return;
      const esc = window.CS.escapeHtml;
      const fmt = function (s, c) {
        return window.CS.formatMath(s, c);
      };
      const courses = data.courses.courses;
      const FALLBACK_SHORT = {
        "26MTC01": "CNM",
        "26PYC01": "OQT",
        "26CSC01": "PSPC",
        "26EGC01": "CE",
        "26ECC40": "BES",
        "26PYC02": "OQT Lab",
        "26EGC02": "CS Lab",
        "26CSC02": "PSPC Lab",
        "26MEC02": "CAED",
        "26ECC41": "BES Lab"
      };
      function shortOf(codeOrObj) {
        if (codeOrObj && typeof codeOrObj === "object") {
          return codeOrObj.short || FALLBACK_SHORT[codeOrObj.code] || codeOrObj.code || "";
        }
        const found = courses.find(function (c) {
          return c.code === codeOrObj;
        });
        return (found && found.short) || FALLBACK_SHORT[codeOrObj] || codeOrObj || "";
      }

      let selectedCourse = courses[0].code;
      let budgetMinutes = 60;
      let feed = [];
      let activeIdx = 0;
      let timerHandle = null;
      let remainingSec = 0;
      let running = false;
      const gotItMap = {};

      function rankWeakUnits(code) {
        const uData = data.units[code];
        const p = window.CS.getProgress();
        if (!uData || !uData.units) return [];
        const unitStats = uData.units.map(function (u) {
          const completed = !!p.completedUnits[code + "-U" + u.unit];
          const attempts = (p.quizAttempts || []).filter(function (a) {
            return a.course === code && Number(a.unit) === Number(u.unit);
          });
          const avg = attempts.length
            ? Math.round(
                attempts.reduce(function (s, a) {
                  return s + a.pct;
                }, 0) / attempts.length
              )
            : null;
          const vaultHits = Object.values(p.mistakeVault || {}).filter(function (v) {
            return v.course === code && Number(v.unit) === Number(u.unit);
          }).length;
          let risk = 0;
          if (!completed) risk += 45;
          if (avg === null) risk += 25;
          else risk += Math.max(0, 100 - avg);
          risk += vaultHits * 18;
          return { unitObj: u, risk: risk, completed: completed, avg: avg, vaultHits: vaultHits };
        });
        unitStats.sort(function (a, b) {
          return b.risk - a.risk;
        });
        return unitStats;
      }

      function buildFeed() {
        const ranked = rankWeakUnits(selectedCourse);
        const cap = budgetMinutes <= 30 ? 15 : budgetMinutes <= 60 ? 28 : 55;
        const out = [];
        ranked.forEach(function (entry, rIdx) {
          const u = entry.unitObj;
          const priority = rIdx < 2 ? "High Priority (Weakest)" : "Quick Refresh";
          (u.keyConcepts || []).forEach(function (k, ki) {
            if (/[=<>/^]|sqrt|lambda|theta|ohm|Rule|Theorem|Law/i.test(k)) {
              out.push({
                id: "CRAM-F-" + u.unit + "-" + ki,
                course: selectedCourse,
                unit: u.unit,
                unitTitle: u.title,
                kind: "Formula / Law",
                priority: priority,
                title: u.title,
                body: k,
                hint: ""
              });
            }
          });
          (u.quickGlance || []).forEach(function (g, gi) {
            out.push({
              id: "CRAM-QG-" + u.unit + "-" + gi,
              course: selectedCourse,
              unit: u.unit,
              unitTitle: u.title,
              kind: "Quick Glance",
              priority: priority,
              title: "Recall Point #" + (gi + 1),
              body: g,
              hint: ""
            });
          });
          (u.questionBank || []).slice(0, 3).forEach(function (qb) {
            out.push({
              id: "CRAM-QB-" + qb.id,
              course: selectedCourse,
              unit: u.unit,
              unitTitle: u.title,
              kind: "Question Bank (" + qb.difficulty + ")",
              priority: priority,
              title: qb.id + " · " + qb.type,
              body: qb.question,
              hint: qb.hint
            });
          });
        });
        feed = out.slice(0, cap);
        activeIdx = 0;
        remainingSec = budgetMinutes * 60;
        if (timerHandle) {
          clearInterval(timerHandle);
          timerHandle = null;
        }
        running = true;
        timerHandle = setInterval(function () {
          if (!running) return;
          remainingSec = Math.max(0, remainingSec - 1);
          const cl = document.getElementById("cramClock");
          if (cl) cl.textContent = "Time Left: " + window.CS.formatDuration(remainingSec);
          if (remainingSec <= 0) {
            running = false;
            clearInterval(timerHandle);
            window.CS.toast("Panic Mode Sprint timer finished!");
          }
        }, 1000);
        render();
      }

      function render() {
        const doneCount = feed.filter(function (c) {
          return !!gotItMap[c.id];
        }).length;
        const pct = feed.length ? Math.round((doneCount / feed.length) * 100) : 0;
        const card = feed[activeIdx];
        const uRank = rankWeakUnits(selectedCourse);

        mount.innerHTML =
          '<div class="card">' +
          '<div class="grid-3">' +
          "<div>" +
          '<label for="cramCourseSel" class="muted" style="font-size:0.875rem">Subject / Course</label>' +
          '<select id="cramCourseSel" class="select-input" style="width:100%">' +
          courses
            .map(function (c) {
              return (
                '<option value="' +
                esc(c.code) +
                '"' +
                (c.code === selectedCourse ? " selected" : "") +
                ">" +
                esc(shortOf(c)) +
                " · " +
                esc(c.code) +
                " — " +
                esc(c.title) +
                "</option>"
              );
            })
            .join("") +
          "</select>" +
          "</div>" +
          "<div>" +
          '<label for="cramBudgetSel" class="muted" style="font-size:0.875rem">Time Budget</label>' +
          '<select id="cramBudgetSel" class="select-input" style="width:100%">' +
          '<option value="30"' +
          (budgetMinutes === 30 ? " selected" : "") +
          ">30 Minutes (15 top cards)</option>" +
          '<option value="60"' +
          (budgetMinutes === 60 ? " selected" : "") +
          ">60 Minutes (28 priority cards)</option>" +
          '<option value="180"' +
          (budgetMinutes === 180 ? " selected" : "") +
          ">3 Hours (55 full-sweep cards)</option>" +
          "</select>" +
          "</div>" +
          '<div style="display:flex;align-items:flex-end;gap:8px">' +
          '<button type="button" id="cramStartBtn" class="btn btn--primary" style="width:100%">Start Panic Sprint</button>' +
          "</div>" +
          "</div>" +
          '<div class="row-wrap" style="margin-top:4px">' +
          '<span class="muted" style="font-size:0.8125rem">Unit Order by Weakness:</span>' +
          uRank
            .map(function (r, idx) {
              return (
                '<span class="badge ' +
                (idx < 2 ? "badge--warn" : "badge--neutral") +
                ' mono">U' +
                r.unitObj.unit +
                (r.avg !== null ? " (" + r.avg + "%)" : "") +
                "</span>"
              );
            })
            .join("") +
          "</div>" +
          "</div>" +
          (feed.length && card
            ? '<div class="card" style="margin-top:16px">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
              '<div class="row-wrap">' +
              '<span class="badge badge--accent mono">Card ' +
              (activeIdx + 1) +
              " / " +
              feed.length +
              "</span>" +
              '<span class="badge badge--warn">' +
              esc(card.priority) +
              "</span>" +
              '<span class="badge badge--neutral">' +
              esc(card.kind) +
              "</span>" +
              "</div>" +
              '<span id="cramClock" class="badge badge--ok mono">Time Left: ' +
              window.CS.formatDuration(remainingSec) +
              "</span>" +
              "</div>" +
              '<div class="progress-track"><div class="progress-fill" style="width:' +
              pct +
              '%"></div></div>' +
              '<div id="cramCardBox" class="glance-box" style="min-height:200px;display:flex;flex-direction:column;justify-content:center;gap:10px;touch-action:pan-y">' +
              '<div class="muted mono" style="font-size:0.8125rem">' +
              '<span class="subject-short">' +
              esc(shortOf(card.course)) +
              "</span> · " +
              esc(card.course) +
              " · Unit " +
              esc(card.unit) +
              " · " +
              esc(card.title) +
              "</div>" +
              '<p style="font-size:1.125rem;font-weight:500">' +
              fmt(card.body, card.course) +
              "</p>" +
              (card.hint
                ? '<details><summary style="cursor:pointer;color:var(--action);font-weight:600;min-height:44px;display:flex;align-items:center">Reveal Exam Answer Approach</summary><p class="muted" style="margin-top:6px">' +
                  fmt(card.hint, card.course) +
                  "</p></details>"
                : "") +
              "</div>" +
              '<div class="row-wrap" style="justify-content:space-between">' +
              '<div class="row-wrap">' +
              '<button type="button" id="cramPrevBtn" class="btn btn--sm btn--secondary">Prev</button>' +
              '<button type="button" id="cramGotItBtn" class="btn btn--sm ' +
              (gotItMap[card.id] ? "btn--primary" : "btn--secondary") +
              '">' +
              (gotItMap[card.id] ? "Got It ✓" : "Got It") +
              "</button>" +
              '<button type="button" id="cramNextBtn" class="btn btn--sm btn--primary">Next Card</button>' +
              "</div>" +
              '<span class="muted mono" style="font-size:0.8125rem">' +
              doneCount +
              " / " +
              feed.length +
              " checked off</span>" +
              "</div>" +
              "</div>"
            : "");

        document.getElementById("cramCourseSel").addEventListener("change", function (e) {
          selectedCourse = /** @type {HTMLSelectElement} */ (e.target).value;
          buildFeed();
        });
        document.getElementById("cramBudgetSel").addEventListener("change", function (e) {
          budgetMinutes = Number(/** @type {HTMLSelectElement} */ (e.target).value);
          buildFeed();
        });
        document.getElementById("cramStartBtn").addEventListener("click", buildFeed);

        const prevBtn = document.getElementById("cramPrevBtn");
        const nextBtn = document.getElementById("cramNextBtn");
        const gotBtn = document.getElementById("cramGotItBtn");
        const box = document.getElementById("cramCardBox");
        if (prevBtn)
          prevBtn.addEventListener("click", function () {
            activeIdx = (activeIdx - 1 + feed.length) % feed.length;
            render();
          });
        if (nextBtn)
          nextBtn.addEventListener("click", function () {
            activeIdx = (activeIdx + 1) % feed.length;
            render();
          });
        if (gotBtn)
          gotBtn.addEventListener("click", function () {
            gotItMap[card.id] = !gotItMap[card.id];
            if (gotItMap[card.id] && activeIdx < feed.length - 1) activeIdx++;
            render();
          });
        if (box) {
          let sx = 0;
          box.addEventListener(
            "touchstart",
            function (e) {
              if (e.touches && e.touches[0]) sx = e.touches[0].clientX;
            },
            { passive: true }
          );
          box.addEventListener("touchend", function (e) {
            if (!e.changedTouches || !e.changedTouches[0]) return;
            const dx = e.changedTouches[0].clientX - sx;
            if (dx >= 60) {
              gotItMap[card.id] = true;
              activeIdx = (activeIdx + 1) % feed.length;
              render();
            } else if (dx <= -60) {
              activeIdx = (activeIdx - 1 + feed.length) % feed.length;
              render();
            }
          });
        }
      }

      buildFeed();
      if (window.CSFeatures) {
        window.CSFeatures.register({
          id: "cram-mode",
          title: "Exam-Eve Panic Mode Sprint",
          pages: ["cram"],
          priority: 20,
          mount: function () {
            return !!document.getElementById("cramMount");
          }
        });
        if (typeof window.CSFeatures.mountAll === "function") {
          window.CSFeatures.mountAll({ page: "cram" });
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initCramPage);
})();
