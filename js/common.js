(function () {
  const STORAGE_KEY = "cs_progress_v1";
  const THEME_KEY = "cs_theme_v1";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completedUnits: parsed.completedUnits || {},
          quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
          revisionAttempts: Array.isArray(parsed.revisionAttempts) ? parsed.revisionAttempts : [],
          selectedBranch: parsed.selectedBranch || "IT"
        };
      }
    } catch (e) {}
    return { completedUnits: {}, quizAttempts: [], revisionAttempts: [], selectedBranch: "IT" };
  }

  function saveProgress(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function toggleUnitComplete(courseCode, unitNum) {
    const p = getProgress();
    const key = courseCode + "-U" + unitNum;
    if (p.completedUnits[key]) {
      delete p.completedUnits[key];
    } else {
      p.completedUnits[key] = new Date().toISOString();
    }
    saveProgress(p);
    return !!p.completedUnits[key];
  }

  function isUnitComplete(courseCode, unitNum) {
    const p = getProgress();
    return !!p.completedUnits[courseCode + "-U" + unitNum];
  }

  function recordQuizAttempt(entry) {
    const p = getProgress();
    p.quizAttempts.unshift(entry);
    if (p.quizAttempts.length > 100) p.quizAttempts.length = 100;
    saveProgress(p);
  }

  function recordRevisionAttempt(entry) {
    const p = getProgress();
    p.revisionAttempts.unshift(entry);
    if (p.revisionAttempts.length > 50) p.revisionAttempts.length = 50;
    saveProgress(p);
  }

  function getCourseCompletion(courseCode) {
    const uData = window.CS_DATA && window.CS_DATA.units[courseCode];
    if (!uData || !uData.units) return { done: 0, total: 0, pct: 0 };
    const total = uData.units.length;
    let done = 0;
    const p = getProgress();
    for (let i = 0; i < total; i++) {
      if (p.completedUnits[courseCode + "-U" + uData.units[i].unit]) done++;
    }
    return { done: done, total: total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
    const btn = document.getElementById("themeToggle");
    if (btn) {
      btn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
      btn.textContent = theme === "dark" ? "Light" : "Dark";
    }
  }

  function initTheme() {
    let saved = "light";
    try {
      const s = localStorage.getItem(THEME_KEY);
      if (s === "dark" || s === "light") saved = s;
    } catch (e) {}
    applyTheme(saved);
  }

  function initNav() {
    const toggle = document.getElementById("themeToggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        applyTheme(cur === "dark" ? "light" : "dark");
      });
    }
    const menuBtn = document.getElementById("navToggle");
    const drawer = document.getElementById("mobileDrawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", function () {
        const open = drawer.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
        menuBtn.textContent = open ? "Close" : "Menu";
      });
      drawer.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          drawer.classList.remove("open");
          menuBtn.setAttribute("aria-expanded", "false");
          menuBtn.textContent = "Menu";
        });
      });
    }
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + "m " + (s < 10 ? "0" : "") + s + "s";
  }

  window.CS = {
    escapeHtml: escapeHtml,
    getProgress: getProgress,
    saveProgress: saveProgress,
    toggleUnitComplete: toggleUnitComplete,
    isUnitComplete: isUnitComplete,
    recordQuizAttempt: recordQuizAttempt,
    recordRevisionAttempt: recordRevisionAttempt,
    getCourseCompletion: getCourseCompletion,
    formatDuration: formatDuration,
    STORAGE_KEY: STORAGE_KEY
  };

  initTheme();
  document.addEventListener("DOMContentLoaded", initNav);
})();
