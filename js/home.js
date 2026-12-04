import { renderDailyReviewQueue } from "./features/daily-review-runner.js";
import { renderDaily5 } from "./features/daily5-widget.js";

function initHome() {
  window.CS.whenReady(function (/** @type {Record<string, any>} */ data) {
    if (!data || !data.courses) return;
    const esc = window.CS.escapeHtml;
    let activeBranch = window.CS.getProgress().selectedBranch || "IT";

    const branchGrid = document.getElementById("branchGrid");
    const branchBanner = document.getElementById("branchBanner");
    const theoryGrid = document.getElementById("theoryGrid");
    const practicalGrid = document.getElementById("practicalGrid");
    const pyqPreview = document.getElementById("homePyqGrid");
    const searchInput = /** @type {HTMLInputElement|null} */ (document.getElementById("globalSearch"));
    const searchResults = document.getElementById("searchResults");

    function renderContinueStrip() {
      const host = document.getElementById("homeWidgetsHost");
      if (!host) return;
      const p = window.CS.getProgress();
      const recent = p.recentHistory || [];
      const streak = p.streak || { current: 0, longest: 0, dailyGoal: 2, dailyLog: {} };
      const todayKey = new Date().toISOString().slice(0, 10);
      const todayCount = (streak.dailyLog && streak.dailyLog[todayKey]) || 0;
      const examEntries = Object.keys(p.examDates || {})
        .filter(function (k) {
          return p.examDates[k];
        })
        .map(function (code) {
          const days = Math.ceil((Date.parse(p.examDates[code]) - Date.now()) / 86400000);
          return { code: code, date: p.examDates[code], days: days };
        })
        .sort(function (a, b) {
          return a.days - b.days;
        });

      let resumeBtnHtml = "";
      try {
        const rRaw = localStorage.getItem("cs_resume_reading_v1");
        if (rRaw) {
          const rObj = JSON.parse(rRaw);
          if (rObj && rObj.course && Date.now() - rObj.ts < 7 * 86400000) {
            const rLbl = rObj.unitId ? rObj.unitId.replace("unit-", "Unit ") : "#" + (rObj.tab || "units");
            resumeBtnHtml =
              '<a class="btn btn--sm btn--primary" href="pages/' +
              esc(rObj.course) +
              '.html?resume=1">Resume ' +
              esc(rObj.course) +
              " · " +
              esc(rLbl) +
              "</a>";
          }
        }
      } catch (e) {
        if (window.CS && window.CS.reportError) window.CS.reportError("home:resume-read", e);
      }

      const recentHtml =
        recent.length || resumeBtnHtml
          ? '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
            "<h3>Continue Studying</h3>" +
            '<span class="muted" style="font-size:0.8125rem">Last ' +
            recent.length +
            " visited</span>" +
            "</div>" +
            '<div class="row-wrap">' +
            resumeBtnHtml +
            recent
              .map(function (/** @type {Record<string, any>} */ r) {
                return (
                  '<a class="btn btn--sm btn--secondary" href="' +
                  esc(r.href) +
                  '">' +
                  esc(r.code) +
                  " · #" +
                  esc(r.tab) +
                  "</a>"
                );
              })
              .join("") +
            "</div>" +
            "</div>"
          : "";

      const countdownHtml =
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
        "<h3>Study Streak &amp; Exam Countdown</h3>" +
        '<span class="badge badge--accent mono">Streak: ' +
        (streak.current || 0) +
        "d (Best: " +
        (streak.longest || 0) +
        "d) · Today: " +
        todayCount +
        "/" +
        (streak.dailyGoal || 2) +
        "</span>" +
        "</div>" +
        (examEntries.length
          ? '<div class="row-wrap">' +
            examEntries
              .map(function (ex) {
                const cls = ex.days <= 7 ? "badge--err" : ex.days <= 21 ? "badge--warn" : "badge--ok";
                const lbl = ex.days < 0 ? "Past" : ex.days === 0 ? "Today" : ex.days + "d left";
                return '<span class="badge ' + cls + ' mono">' + esc(ex.code) + ": " + lbl + "</span>";
              })
              .join("") +
            "</div>"
          : '<p class="muted" style="font-size:0.875rem">Add Cycle Test / SEE exam dates below to see live countdown badges.</p>') +
        '<form id="examDateForm" class="row-wrap">' +
        '<label for="examCourseSel" class="sr-only">Exam course</label>' +
        '<select id="examCourseSel" class="select-input">' +
        data.courses.courses
          .map(function (/** @type {Record<string, any>} */ c) {
            return '<option value="' + esc(c.code) + '">' + esc(c.code) + "</option>";
          })
          .join("") +
        "</select>" +
        '<label for="examDateInput" class="sr-only">Exam date</label>' +
        '<input id="examDateInput" type="date" class="select-input">' +
        '<button type="submit" class="btn btn--sm btn--primary">Save Date</button>' +
        '<button type="button" id="clearExamDateBtn" class="btn btn--sm btn--secondary">Clear</button>' +
        "</form>" +
        "</div>";

      host.innerHTML = recentHtml ? '<div class="grid-2">' + recentHtml + countdownHtml + "</div>" : countdownHtml;

      const exForm = document.getElementById("examDateForm");
      if (exForm) {
        exForm.addEventListener("submit", function (e) {
          e.preventDefault();
          const sel = /** @type {HTMLSelectElement|null} */ (document.getElementById("examCourseSel"));
          const dt = /** @type {HTMLInputElement|null} */ (document.getElementById("examDateInput"));
          if (!sel || !dt || !dt.value) return;
          const pr = window.CS.getProgress();
          pr.examDates[sel.value] = dt.value;
          window.CS.saveProgress(pr);
          window.CS.toast("Saved exam date for " + sel.value);
          renderContinueStrip();
        });
      }
      const clrBtn = document.getElementById("clearExamDateBtn");
      if (clrBtn) {
        clrBtn.addEventListener("click", function () {
          const sel = /** @type {HTMLSelectElement|null} */ (document.getElementById("examCourseSel"));
          if (!sel) return;
          const pr = window.CS.getProgress();
          delete pr.examDates[sel.value];
          window.CS.saveProgress(pr);
          window.CS.toast("Cleared exam date for " + sel.value);
          renderContinueStrip();
        });
      }
    }

    function renderBranches() {
      if (!branchGrid) return;
      branchGrid.innerHTML = data.courses.branches
        .map(function (/** @type {Record<string, any>} */ b) {
          const isSelected = b.id === activeBranch;
          const badgeClass = b.status === "loaded" ? "badge--ok" : "badge--warn";
          return (
            '<button type="button" class="card ' +
            (isSelected ? "is-selected" : "") +
            '" data-branch="' +
            esc(b.id) +
            '" aria-pressed="' +
            (isSelected ? "true" : "false") +
            '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%">' +
            '<span class="mono" style="font-size:1.125rem;font-weight:600">' +
            esc(b.short) +
            "</span>" +
            '<span class="badge ' +
            badgeClass +
            '">' +
            esc(b.statusLabel) +
            "</span>" +
            "</div>" +
            '<p style="font-weight:500">' +
            esc(b.name) +
            "</p>" +
            '<p class="muted" style="font-size:0.875rem">Open Semester-1 course list</p>' +
            "</button>"
          );
        })
        .join("");

      branchGrid.querySelectorAll("button[data-branch]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeBranch = btn.getAttribute("data-branch") || "IT";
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
        const rows = data.courses.courses
          .map(function (/** @type {Record<string, any>} */ c) {
            return (
              '<tr><th scope="row" class="mono">' +
              esc(c.code) +
              "</th><td>" +
              esc(c.title) +
              "</td>" +
              branches
                .map(function (/** @type {Record<string, any>} */ b) {
                  const ok = b.status === "loaded" && c.branches.indexOf(b.id) !== -1;
                  return '<td class="num">' + (ok ? "Loaded" : "[Scheme pending upload]") + "</td>";
                })
                .join("") +
              "</tr>"
            );
          })
          .join("");
        cmpHost.innerHTML =
          '<details class="card">' +
          '<summary style="cursor:pointer;font-weight:600">Branch Syllabus Comparison Matrix (CSE / IT / CIC / CSM / CSE-IoT / AI&amp;DS)</summary>' +
          '<div class="table-wrap" style="margin-top:12px"><table><caption>R26 Semester-1 Branch Course Mapping</caption><thead><tr><th scope="col">Code</th><th scope="col">Course</th>' +
          branches
            .map(function (/** @type {Record<string, any>} */ b) {
              return '<th scope="col" class="num">' + esc(b.short) + "</th>";
            })
            .join("") +
          "</tr></thead><tbody>" +
          rows +
          "</tbody></table></div>" +
          "</details>";
      }
    }

    /** @param {Record<string, any>} c */
    function courseCardHtml(c) {
      const comp = window.CS.getCourseCompletion(c.code);
      const ready = window.CS.getCourseReadiness(c.code);
      const hrs = c.type === "Theory" ? c.L + "L hrs/wk" : (c.P || c.D) + (c.D ? "D" : "P") + " hrs/wk";
      return (
        '<a class="card" href="pages/' +
        esc(c.code) +
        '.html">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span class="mono badge badge--accent">' +
        esc(c.code) +
        "</span>" +
        '<span class="badge ' +
        (ready.score >= 70 ? "badge--ok" : "badge--neutral") +
        ' mono">Ready ' +
        ready.score +
        "%</span>" +
        '<span class="mono muted" style="font-size:0.875rem">' +
        esc(c.credits) +
        " cr</span>" +
        "</div>" +
        "<h3>" +
        esc(c.title) +
        "</h3>" +
        '<div class="meta-row">' +
        "<span>" +
        esc(hrs) +
        "</span>" +
        "<span>CIE " +
        esc(c.cie) +
        " / SEE " +
        esc(c.see) +
        "</span>" +
        "</div>" +
        '<div style="margin-top:auto;padding-top:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:0.8125rem;margin-bottom:4px">' +
        '<span class="muted">Units</span>' +
        '<span class="mono">' +
        comp.done +
        "/" +
        comp.total +
        " (" +
        comp.pct +
        "%)</span>" +
        "</div>" +
        '<div class="progress-track"><div class="progress-fill" style="width:' +
        comp.pct +
        '%"></div></div>' +
        "</div>" +
        "</a>"
      );
    }

    function renderCourses() {
      const bObj =
        data.courses.branches.find(function (/** @type {Record<string, any>} */ b) {
          return b.id === activeBranch;
        }) || data.courses.branches[0];
      if (branchBanner) {
        const cls = bObj.status === "loaded" ? "callout callout--ok" : "callout callout--warn";
        branchBanner.className = cls;
        branchBanner.innerHTML =
          "<strong>" +
          esc(bObj.name) +
          " (" +
          esc(bObj.short) +
          ") — " +
          esc(bObj.statusLabel) +
          '</strong><p style="margin-top:4px;font-size:0.9375rem">' +
          esc(bObj.note) +
          "</p>";
      }
      const list = data.courses.courses;
      if (theoryGrid)
        theoryGrid.innerHTML = list
          .filter(function (/** @type {Record<string, any>} */ c) {
            return c.type === "Theory";
          })
          .map(courseCardHtml)
          .join("");
      if (practicalGrid)
        practicalGrid.innerHTML = list
          .filter(function (/** @type {Record<string, any>} */ c) {
            return c.type === "Practical";
          })
          .map(courseCardHtml)
          .join("");
    }

    function renderPyqPreview() {
      if (!pyqPreview || !data.pyq) return;
      const official = data.pyq.officialPapers.slice(0, 4);
      const samples = data.pyq.samplePapers.slice(0, 2);
      const cards = official
        .map(function (/** @type {Record<string, any>} */ p) {
          return (
            '<a class="card" href="' +
            esc(p.file) +
            '" target="_blank" rel="noopener">' +
            '<div style="display:flex;justify-content:space-between;gap:8px">' +
            '<span class="mono badge badge--ok">' +
            esc(p.course) +
            "</span>" +
            '<span class="badge badge--neutral">' +
            esc(p.regulation) +
            " · " +
            esc(p.session) +
            "</span>" +
            "</div>" +
            "<h3>" +
            esc(p.title) +
            "</h3>" +
            '<p class="muted" style="font-size:0.875rem">Legacy code ' +
            esc(p.legacyCode) +
            " · " +
            esc(p.mappedUnits) +
            "</p>" +
            "</a>"
          );
        })
        .concat(
          samples.map(function (/** @type {Record<string, any>} */ s) {
            return (
              '<a class="card" href="pages/pyq.html#' +
              esc(s.id) +
              '">' +
              '<div style="display:flex;justify-content:space-between;gap:8px">' +
              '<span class="mono badge badge--warn">' +
              esc(s.course) +
              "</span>" +
              '<span class="badge badge--warn">Sample (not official PYQ)</span>' +
              "</div>" +
              "<h3>" +
              esc(s.title) +
              "</h3>" +
              '<p class="muted" style="font-size:0.875rem">' +
              esc(s.label) +
              "</p>" +
              "</a>"
            );
          })
        );
      pyqPreview.innerHTML = cards.join("");
    }

    function renderDownloadStrip() {
      const host = document.getElementById("homeDownloadStrip");
      if (!host) return;
      const os = window.CSPlatform && window.CSPlatform.getOS ? window.CSPlatform.getOS() : "web";
      /** @type {Record<string, { title: string, btn: string }>} */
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
        '<div class="row-wrap"><span class="badge badge--accent">' +
        esc(rec.title) +
        '</span><span class="muted" style="font-size:0.875rem">Windows · macOS · Linux · Android · iOS</span></div>' +
        "<strong>Study 100% offline anywhere with all 10 courses, 400 MCQs, and 186 files.</strong>" +
        "</div>" +
        '<div class="os-pill-row">' +
        '<a class="btn btn--primary" href="pages/downloads.html">' +
        esc(rec.btn) +
        "</a>" +
        '<a class="btn btn--secondary" href="pages/quick-glance.html">Open Quick Glance</a>' +
        "</div>" +
        "</div>";
    }

    if (searchInput && searchResults) {
      /** @type {ReturnType<typeof setTimeout>|null} */
      let debTimer = null;
      searchInput.addEventListener(
        "focus",
        function () {
          window.CS.ensureSearchIndex();
        },
        { passive: true }
      );
      searchInput.addEventListener("input", function () {
        if (debTimer) clearTimeout(debTimer);
        debTimer = setTimeout(function () {
          const rawQ = searchInput.value.trim();
          if (rawQ.length < 2) {
            searchResults.classList.remove("active");
            searchResults.innerHTML = "";
            return;
          }
          window.CS.ensureSearchIndex().then(function (/** @type {Array<Record<string, any>>} */ index) {
            /** @type {Array<{ item: Record<string, any>, score: number }>} */
            const scored = [];
            for (let i = 0; i < index.length; i++) {
              const sc = window.CS.fuzzyScore(index[i].x, rawQ);
              if (sc > 0) scored.push({ item: index[i], score: sc });
            }
            scored.sort(function (a, b) {
              return b.score - a.score;
            });
            const hits = scored.slice(0, 14);
            window.CS.announce(hits.length + " search results found.");
            if (!hits.length) {
              searchResults.innerHTML =
                '<div class="search-hit"><span class="muted">No matching courses, units, MCQs, or PYQs found for "' +
                esc(rawQ) +
                '".</span></div>';
            } else {
              searchResults.innerHTML = hits
                .map(function (row) {
                  const h = row.item;
                  const title = h.t.length > 95 ? h.t.slice(0, 95) + "..." : h.t;
                  return (
                    '<a class="search-hit" href="' +
                    esc(h.h) +
                    '">' +
                    "<span><strong>" +
                    esc(h.c) +
                    "</strong> · " +
                    window.CS.highlightMatch(title, rawQ) +
                    "</span>" +
                    '<span class="badge badge--neutral">' +
                    esc(h.k) +
                    "</span>" +
                    "</a>"
                  );
                })
                .join("");
            }
            searchResults.classList.add("active");
          });
        }, 120);
      });
    }

    if (window.CSFeatures) {
      window.CSFeatures.register({
        id: "daily-review-queue",
        title: "Unified Daily Review Queue",
        pages: ["home"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("dailyReviewHost");
        }
      });
      window.CSFeatures.register({
        id: "daily-5",
        title: "Daily 5 Cross-Subject Micro-Challenge",
        pages: ["home"],
        priority: 22,
        mount: function () {
          return !!document.getElementById("daily5Host");
        }
      });
      window.CSFeatures.register({
        id: "study-streaks",
        title: "Study Streaks & Exam Countdown",
        pages: ["home"],
        priority: 24,
        mount: function () {
          return !!document.getElementById("homeWidgetsHost");
        }
      });
    }

    renderDownloadStrip();
    renderDailyReviewQueue(data);
    renderDaily5(renderContinueStrip);
    renderContinueStrip();
    renderBranches();
    renderCourses();
    renderPyqPreview();

    if (window.CSFeatures && typeof window.CSFeatures.mountAll === "function") {
      window.CSFeatures.mountAll({ page: "home" });
    }

    window.addEventListener("cs:storage-sync", function () {
      renderContinueStrip();
      renderCourses();
    });
  });
}

document.addEventListener("DOMContentLoaded", initHome);
