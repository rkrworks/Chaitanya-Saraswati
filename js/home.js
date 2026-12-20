import { enrichSearchText, getCourseShort } from "./core/search.js";
import { renderDailyReviewQueue } from "./features/daily-review-runner.js";
import { renderDaily5 } from "./features/daily5-widget.js";
import {
  renderBranchesSection,
  renderCoursesSection,
  renderDownloadStripSection,
  renderPyqPreviewSection
} from "./features/home-sections.js";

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
            const rShort = getCourseShort(rObj.course, data.courses.courses);
            resumeBtnHtml =
              '<a class="btn btn--sm btn--primary" href="pages/' +
              esc(rObj.course) +
              '.html?resume=1">Resume ' +
              esc(rShort ? rShort + " · " + rObj.course : rObj.course) +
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
                const rShort = getCourseShort(r.code, data.courses.courses);
                return (
                  '<a class="btn btn--sm btn--secondary" href="' +
                  esc(r.href) +
                  '">' +
                  (rShort ? '<span class="subject-short">' + esc(rShort) + "</span> " : "") +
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
                const exShort = getCourseShort(ex.code, data.courses.courses);
                return (
                  '<span class="badge ' +
                  cls +
                  ' mono">' +
                  esc(exShort ? exShort + " · " + ex.code : ex.code) +
                  ": " +
                  lbl +
                  "</span>"
                );
              })
              .join("") +
            "</div>"
          : '<p class="muted" style="font-size:0.875rem">Add Cycle Test / SEE exam dates below to see live countdown badges.</p>') +
        '<form id="examDateForm" class="row-wrap">' +
        '<label for="examCourseSel" class="sr-only">Exam course</label>' +
        '<select id="examCourseSel" class="select-input">' +
        data.courses.courses
          .map(function (/** @type {Record<string, any>} */ c) {
            const cShort = getCourseShort(c);
            return (
              '<option value="' +
              esc(c.code) +
              '">' +
              esc(cShort) +
              " · " +
              esc(c.code) +
              " — " +
              esc(c.title) +
              "</option>"
            );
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
      renderBranchesSection({
        data: data,
        activeBranch: activeBranch,
        branchGrid: branchGrid,
        onSelectBranch: function (chosen) {
          activeBranch = chosen;
          renderBranches();
          renderCourses();
        }
      });
    }

    function renderCourses() {
      renderCoursesSection(data, activeBranch, branchBanner, theoryGrid, practicalGrid);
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
              const sc = window.CS.fuzzyScore(enrichSearchText(index[i]), rawQ);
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
                  const hShort = getCourseShort(h.c, data.courses.courses);
                  const showShort = hShort && hShort !== h.c;
                  const title = h.t.length > 95 ? h.t.slice(0, 95) + "..." : h.t;
                  return (
                    '<a class="search-hit" href="' +
                    esc(h.h) +
                    '">' +
                    "<span>" +
                    (showShort ? '<span class="subject-short">' + esc(hShort) + "</span> " : "") +
                    "<strong>" +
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

    renderDownloadStripSection();
    renderDailyReviewQueue(data);
    renderDaily5(renderContinueStrip);
    renderContinueStrip();
    renderBranches();
    renderCourses();
    renderPyqPreviewSection(data, pyqPreview);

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
