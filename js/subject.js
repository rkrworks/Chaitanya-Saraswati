import { getCourseShort, getScrollBehavior } from "./core/search.js";
import { renderLabLogbook } from "./features/subject-logbook.js";
import { initMcqPanel } from "./features/subject-mcq.js";
import { renderOverview } from "./features/subject-overview.js";
import { renderQbPanel } from "./features/subject-qb.js";
import { renderResourcesPanel } from "./features/subject-resources.js";
import { initRevisionPanel } from "./features/subject-revision.js";
import { renderUnitsPanel } from "./features/subject-units.js";
import { getResumeState, saveResumeState } from "./storage/logbook-store.js";

/**
 * Record the current subject & active tab in recent visit history.
 * @param {Record<string, any>} course
 * @param {string} tabName
 * @returns {void}
 */
function recordRecentVisit(course, tabName) {
  const p = window.CS.getProgress();
  const list = (p.recentHistory || []).filter(function (/** @type {Record<string, any>} */ it) {
    return it.code !== course.code;
  });
  list.unshift({
    code: course.code,
    short: getCourseShort(course),
    title: course.title,
    tab: tabName || "overview",
    href: "pages/" + course.code + ".html#" + (tabName || "overview"),
    ts: new Date().toISOString()
  });
  if (list.length > 5) list.length = 5;
  p.recentHistory = list;
  window.CS.saveProgress(p);
}

function initSubject() {
  window.CS.whenReady(function (/** @type {Record<string, any>} */ data) {
    if (!data || !data.courses) return;
    const rawCode = document.body.getAttribute("data-course");
    if (!rawCode) return;
    const code = rawCode;
    const esc = window.CS.escapeHtml;
    const allCourses = data.courses.courses;
    const cIdx = allCourses.findIndex(function (/** @type {Record<string, any>} */ c) {
      return c.code === code;
    });
    const course = allCourses[cIdx];
    const unitData = data.units[code];
    const mcqData = data.mcq[code];
    const revData = data.revision[code];
    if (!course || !unitData) return;

    const courseShort = getCourseShort(course);
    if (Array.isArray(unitData.units)) {
      unitData.units.sort(function (/** @type {Record<string, any>} */ a, /** @type {Record<string, any>} */ b) {
        return Number(a.unit) - Number(b.unit);
      });
    }

    document.title = courseShort + " · " + course.code + " " + course.title + " — Chaitanya Saraswati";

    const headerEl = document.getElementById("subjectHeader");
    if (headerEl) {
      const hrs =
        course.type === "Theory"
          ? course.L + "L Hours/Week"
          : (course.P || course.D) + (course.D ? "D" : "P") + " Hours/Week";
      const ready = window.CS.getCourseReadiness(code);
      const prof = window.CS.getProgress().studentProfile || { name: "", roll: "" };
      const switchOpts = allCourses
        .map(function (/** @type {Record<string, any>} */ c) {
          const cShort = getCourseShort(c);
          return (
            '<option value="' +
            esc(c.code) +
            '"' +
            (c.code === code ? " selected" : "") +
            ">" +
            esc(cShort) +
            " · " +
            esc(c.code) +
            " — " +
            esc(c.title) +
            "</option>"
          );
        })
        .join("");

      headerEl.innerHTML =
        (prof.name || prof.roll
          ? '<div class="print-only callout" style="margin-bottom:12px"><strong>Student:</strong> ' +
            esc(prof.name || "—") +
            " · <strong>Roll No:</strong> " +
            esc(prof.roll || "—") +
            "</div>"
          : "") +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:16px">' +
        "<div>" +
        '<div class="eyebrow"><span class="subject-short">' +
        esc(courseShort) +
        '</span> · <span class="mono">' +
        esc(course.code) +
        "</span> · " +
        esc(course.type) +
        " · R26 Semester-1</div>" +
        "<h1>" +
        esc(course.title) +
        "</h1>" +
        "</div>" +
        '<div class="no-print subject-switch-wrap" style="min-width:min(240px,100%);width:100%;max-width:340px">' +
        '<label for="courseQuickSwitch" class="muted" style="display:block;font-size:0.8125rem;margin-bottom:4px">Switch Course (keeps tab)</label>' +
        '<select id="courseQuickSwitch" class="select-input" style="width:100%">' +
        switchOpts +
        "</select>" +
        "</div>" +
        "</div>" +
        '<div class="meta-row" style="margin-top:12px">' +
        '<span class="badge badge--accent mono">' +
        esc(course.credits) +
        " Credits</span>" +
        '<span class="badge badge--neutral">' +
        esc(hrs) +
        "</span>" +
        '<span class="badge badge--neutral">CIE ' +
        esc(course.cie) +
        " / SEE " +
        esc(course.see) +
        "</span>" +
        '<span class="badge badge--neutral">SEE Duration: ' +
        esc(course.seeDuration) +
        "</span>" +
        '<span class="badge ' +
        (ready.score >= 70 ? "badge--ok" : "badge--warn") +
        '">Readiness: ' +
        ready.score +
        "/100</span>" +
        "</div>" +
        '<div class="row-wrap no-print" style="margin-top:10px;justify-content:space-between">' +
        '<p class="muted" style="font-size:0.875rem"><strong>Next recommended action:</strong> ' +
        esc(ready.nextAction) +
        "</p>" +
        '<button type="button" id="subjFocusBtn" class="btn btn--sm btn--secondary">Focus Mode</button>' +
        "</div>" +
        '<div id="resumeBannerHost" class="no-print" style="margin-top:10px"></div>' +
        (course.minExperiments
          ? '<div class="callout callout--ok" style="margin-top:14px"><strong>Requirement:</strong> ' +
            esc(course.minExperiments) +
            "</div>"
          : "") +
        (course.sourceNote
          ? '<div class="callout callout--warn" style="margin-top:12px"><strong>Source audit note:</strong> ' +
            esc(course.sourceNote) +
            "</div>"
          : "");

      const swSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("courseQuickSwitch"));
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

    const allMats = data.materials && data.materials.materials ? data.materials.materials : [];
    const overviewPanel = document.getElementById("panel-overview");
    const unitsPanel = document.getElementById("panel-units");
    const resPanel = document.getElementById("panel-resources");
    const fcPanel = document.getElementById("panel-flashcards");
    const qbPanel = document.getElementById("panel-qb");
    const mcqPanel = document.getElementById("panel-mcq");
    const revPanel = document.getElementById("panel-revision");
    const logbookPanel = document.getElementById("panel-logbook");

    const drawUnits = function () {
      renderUnitsPanel(unitsPanel, code, course, unitData, allMats);
    };
    const drawResources = function () {
      renderResourcesPanel(resPanel, code, course, allMats, drawUnits);
    };

    renderOverview(overviewPanel, code, course, unitData);
    drawUnits();
    drawResources();
    if (fcPanel && code === "26EGC01" && window.CS_EGC_FLASHCARDS) {
      window.CS_EGC_FLASHCARDS.render(fcPanel);
    }
    renderQbPanel(qbPanel, code, unitData);

    const tabBtns = /** @type {HTMLElement[]} */ (Array.from(document.querySelectorAll(".tab-btn")));
    let currentTabName = "overview";

    /**
     * Activate a subject tab panel and update recent history.
     * @param {string} tabName
     * @param {boolean} shouldFocus
     */
    function activateTab(tabName, shouldFocus) {
      currentTabName = tabName;
      tabBtns.forEach(function (b) {
        const match = b.getAttribute("data-tab") === tabName;
        b.setAttribute("aria-selected", match ? "true" : "false");
        if (match) {
          b.scrollIntoView({ inline: "center", block: "nearest", behavior: getScrollBehavior() });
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

    const launchAutoDrill = initMcqPanel(mcqPanel, code, course, unitData, mcqData);
    initRevisionPanel(revPanel, code, course, unitData, revData, launchAutoDrill, activateTab);
    renderLabLogbook(logbookPanel, code, course, unitData);

    const revPanelWrap = document.querySelector("#panel-revision");
    const mainWrap = revPanelWrap ? revPanelWrap.parentNode : null;
    if (mainWrap && cIdx !== -1 && !document.getElementById("coursePager")) {
      const prevC = allCourses[(cIdx - 1 + allCourses.length) % allCourses.length];
      const nextC = allCourses[(cIdx + 1) % allCourses.length];
      const pager = document.createElement("nav");
      pager.id = "coursePager";
      pager.className = "course-pager no-print";
      pager.setAttribute("aria-label", "Course pagination");
      pager.innerHTML =
        '<a class="btn btn--secondary" href="' +
        esc(prevC.code) +
        '.html">&larr; <span class="subject-short">' +
        esc(getCourseShort(prevC)) +
        "</span> " +
        esc(prevC.code) +
        " " +
        esc(prevC.title) +
        "</a>" +
        '<a class="btn btn--secondary" href="' +
        esc(nextC.code) +
        '.html"><span class="subject-short">' +
        esc(getCourseShort(nextC)) +
        "</span> " +
        esc(nextC.code) +
        " " +
        esc(nextC.title) +
        " &rarr;</a>";
      mainWrap.appendChild(pager);
    }

    tabBtns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        const name = btn.getAttribute("data-tab") || "overview";
        activateTab(name, false);
        if (history.replaceState) history.replaceState(null, "", "#" + name);
      });
      btn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") {
          const next = tabBtns[(idx + 1) % tabBtns.length];
          next.focus();
          activateTab(next.getAttribute("data-tab") || "overview", false);
        } else if (e.key === "ArrowLeft") {
          const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
          prev.focus();
          activateTab(prev.getAttribute("data-tab") || "overview", false);
        }
      });
    });

    function handleDeepLink() {
      const params = new URLSearchParams(location.search);
      const wantResume = params.get("resume") === "1";
      const rawHash = (location.hash || "").replace("#", "");
      const validTabs = tabBtns.map(function (b) {
        return b.getAttribute("data-tab");
      });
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
      } else if (!rawHash && savedPos && savedPos.scrollY > 180 && Date.now() - savedPos.ts < 7 * 86400000) {
        const rHost = document.getElementById("resumeBannerHost");
        if (rHost) {
          const unitLabel = savedPos.unitId
            ? savedPos.unitId.replace("unit-", "Unit ")
            : "#" + (savedPos.tab || "units");
          rHost.innerHTML =
            '<div class="callout" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            "<span>Resume where you left off (<strong>" +
            esc(unitLabel) +
            "</strong>)</span>" +
            '<div class="row-wrap">' +
            '<button type="button" id="jumpResumeBtn" class="btn btn--sm btn--primary">Resume</button>' +
            '<button type="button" id="dismissResumeBtn" class="btn btn--sm btn--secondary">Dismiss</button>' +
            "</div>" +
            "</div>";
          const jBtn = document.getElementById("jumpResumeBtn");
          const dBtn = document.getElementById("dismissResumeBtn");
          if (jBtn) {
            jBtn.addEventListener("click", function () {
              rHost.innerHTML = "";
              activateTab(savedPos.tab || "units", false);
              setTimeout(function () {
                window.scrollTo({ top: savedPos.scrollY || 0, behavior: getScrollBehavior() });
              }, 40);
            });
          }
          if (dBtn)
            dBtn.addEventListener("click", function () {
              rHost.innerHTML = "";
            });
        }
      }
    }
    handleDeepLink();
    window.addEventListener("hashchange", handleDeepLink);

    /** @type {ReturnType<typeof setTimeout>|null} */
    let resumeTimer = null;
    let scrollRafPending = false;
    function saveScrollSnapshot() {
      scrollRafPending = false;
      let activeUnitId = "";
      if (currentTabName === "units") {
        const cards = Array.from(document.querySelectorAll('#panel-units article[id^="unit-"]'));
        const threshold = window.innerHeight * 0.45;
        for (let i = 0; i < cards.length; i++) {
          const rect = cards[i].getBoundingClientRect();
          if (rect.top <= threshold && rect.bottom >= 80) {
            activeUnitId = cards[i].id;
            break;
          }
        }
      }
      saveResumeState(code, currentTabName, activeUnitId, window.scrollY);
    }
    window.addEventListener(
      "scroll",
      function () {
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(function () {
          if (scrollRafPending) return;
          scrollRafPending = true;
          requestAnimationFrame(saveScrollSnapshot);
        }, 800);
      },
      { passive: true }
    );

    window.addEventListener("cs:material-read-changed", function () {
      drawUnits();
      drawResources();
    });

    if (window.CSFeatures) {
      window.CSFeatures.register({
        id: "quiz-builder",
        title: "Custom Multi-Unit Quiz Builder",
        pages: ["subject"],
        priority: 25,
        mount: function () {
          return !!mcqPanel;
        }
      });
      window.CSFeatures.register({
        id: "revision-test",
        title: "Timed Revision Test & Strict Exam Mode",
        pages: ["subject"],
        priority: 26,
        mount: function () {
          return !!revPanel;
        }
      });
      window.CSFeatures.register({
        id: "weak-topic-autodrill",
        title: "Weak-Topic Auto-Drill (<60%)",
        pages: ["subject"],
        priority: 27,
        mount: function () {
          return !!mcqPanel;
        }
      });
      window.CSFeatures.register({
        id: "simulators",
        title: "Interactive Math, C Memory, Quantum & Electronics Simulators",
        pages: ["subject"],
        priority: 28,
        mount: function () {
          return !!document.getElementById("simMount");
        }
      });
      window.CSFeatures.register({
        id: "materials-reader",
        title: "Unit Study Materials & In-App Reader",
        pages: ["subject", "materials"],
        priority: 29,
        mount: function () {
          return !!resPanel;
        }
      });
      if (logbookPanel) {
        window.CSFeatures.register({
          id: "lab-logbook",
          title: "Practical Lab Logbook with A4 Print & CSV Export",
          pages: ["subject"],
          priority: 30,
          mount: function () {
            return !!logbookPanel;
          }
        });
      }
      if (typeof window.CSFeatures.mountAll === "function") {
        window.CSFeatures.mountAll({ page: "subject" });
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", initSubject);
