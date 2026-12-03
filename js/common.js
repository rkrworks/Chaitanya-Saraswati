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

  function replaceSqrt(s) {
    let out = s;
    let guard = 0;
    while (out.indexOf("sqrt(") !== -1 && guard < 20) {
      guard++;
      const idx = out.indexOf("sqrt(");
      let depth = 0;
      let end = -1;
      for (let i = idx + 4; i < out.length; i++) {
        if (out[i] === "(") depth++;
        else if (out[i] === ")") {
          depth--;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }
      if (end === -1) break;
      const inner = out.slice(idx + 5, end);
      out = out.slice(0, idx) + '<span class="math-sqrt"><span class="math-rad">&radic;</span><span class="math-radicand">' + inner + '</span></span>' + out.slice(end + 1);
    }
    return out;
  }

  function formatMath(str, courseCode) {
    let s = escapeHtml(str);
    const isCode = courseCode === "26CSC01" || courseCode === "26CSC02";
    if (isCode) {
      s = s.replace(/\bO\(n\^2\)/g, '<span class="math-expr">O(<i>n</i><sup class="m-sup">2</sup>)</span>');
      s = s.replace(/\b2\^n\b/g, '<span class="math-expr">2<sup class="m-sup"><i>n</i></sup></span>');
      s = s.replace(/\blog2\b/g, 'log<sub class="m-sub">2</sub>');
      return s;
    }

    s = s.replace(/\bCr3\+/g, 'Cr<sup class="m-sup">3+</sup>');
    s = s.replace(/\bAl2O3\b/g, 'Al<sub class="m-sub">2</sub>O<sub class="m-sub">3</sub>');
    s = s.replace(/\bSiO2\b/g, 'SiO<sub class="m-sub">2</sub>');

    s = s.replace(/&lt;(psi|phi)\|/g, '<span class="math-expr">&langle;$1|</span>');
    s = s.replace(/\|(psi|phi|00|01|10|11|0|1|\+)\&gt;/g, '<span class="math-expr">|$1&rangle;</span>');
    s = s.replace(/\bU\^dagger\b/g, '<span class="math-expr"><i>U</i><sup class="m-sup">&dagger;</sup></span>');

    s = s.replace(/\bx_bar\b/g, '<span class="math-bar">x</span>');
    s = s.replace(/\by_bar\b/g, '<span class="math-bar">y</span>');

    s = replaceSqrt(s);

    s = s.replace(/\b([A-Za-z0-9\)]+)\^\(([^()]+)\)/g, function (_, base, exp) {
      return base + '<sup class="m-sup">' + exp.replace(/-/g, "&minus;") + '</sup>';
    });
    s = s.replace(/([A-Za-z0-9\)\}]+)\^(-?[A-Za-z0-9]+)/g, function (_, base, exp) {
      return base + '<sup class="m-sup">' + exp.replace(/-/g, "&minus;") + '</sup>';
    });

    s = s.replace(/\b([A-Za-z]+)_\{([^}]+)\}/g, '$1<sub class="m-sub">$2</sub>');
    s = s.replace(/\b([A-Za-z]+)_([A-Za-z0-9]+)\b/g, function (match, base, sub) {
      if (base.length > 6 || /^(http|https|data|file)$/i.test(base)) return match;
      return base + '<sub class="m-sub">' + sub + '</sub>';
    });

    s = s.replace(/\b(A|B)(12|21)\b/g, '$1<sub class="m-sub">$2</sub>');
    s = s.replace(/\b(n|N|C|E|V|R|P|L|k|x|y)([0-4])\b/g, function (match, base, digit) {
      if (base === "C" && (digit === "0" || digit === "1" || digit === "2" || digit === "3" || digit === "4")) {
        return base + '<sub class="m-sub">' + digit + '</sub>';
      }
      return base + '<sub class="m-sub">' + digit + '</sub>';
    });

    s = s.replace(/\bpartial\b/g, "&part;");
    s = s.replace(/\bhbar\b/g, "&#8463;");
    s = s.replace(/\bDelta\b/g, "&Delta;");
    s = s.replace(/\bdelta\b/g, "&delta;");
    s = s.replace(/\bnabla\b/g, "&nabla;");
    s = s.replace(/\blambda\b/g, "&lambda;");
    s = s.replace(/\btheta\b/g, "&theta;");
    s = s.replace(/\balpha\b/g, "&alpha;");
    s = s.replace(/\bbeta\b/g, "&beta;");
    s = s.replace(/\bgamma\b/g, "&gamma;");
    s = s.replace(/\bsigma\b/g, "&sigma;");
    s = s.replace(/\bomega\b/g, "&omega;");
    s = s.replace(/\bepsilon\b/g, "&varepsilon;");
    s = s.replace(/\bkappa\b/g, "&kappa;");
    s = s.replace(/\bphi\b/g, "&phi;");
    s = s.replace(/\bpsi\b/g, "&psi;");
    s = s.replace(/\brho\b/g, "&rho;");
    s = s.replace(/\bpi\b/g, "&pi;");
    s = s.replace(/\bmu\b/g, "&mu;");
    s = s.replace(/\bnu\b/g, "&nu;");
    s = s.replace(/\beta\b/g, "&eta;");
    s = s.replace(/\binfinity\b/g, "&infin;");
    s = s.replace(/\+inf\b/g, "+&infin;");
    s = s.replace(/-inf\b/g, "&minus;&infin;");
    s = s.replace(/\bintegral\(/g, "&int;(");
    s = s.replace(/\bint\s+/g, "&int; ");
    s = s.replace(/\bAngstrom\b/g, "&Aring;");
    s = s.replace(/\bdeg\b/g, "&deg;");
    s = s.replace(/\bk-ohm\b/g, "k&Omega;");
    s = s.replace(/\bohm\b/g, "&Omega;");
    s = s.replace(/\buA\b/g, "&mu;A");
    s = s.replace(/\buW\b/g, "&mu;W");
    s = s.replace(/\bus\b/g, "&mu;s");
    s = s.replace(/\blog10\b/g, 'log<sub class="m-sub">10</sub>');

    s = s.replace(/\+\/-/g, "&plusmn;");
    s = s.replace(/&lt;=/g, "&le;");
    s = s.replace(/&gt;=/g, "&ge;");
    s = s.replace(/!=/g, "&ne;");
    s = s.replace(/=&gt;/g, "&rArr;");
    s = s.replace(/-&gt;/g, "&rarr;");
    s = s.replace(/(\s)~(\s?[0-9])/g, "$1&approx;$2");
    s = s.replace(/(\d|\b)\s*\*\s*(\d|&|[A-Za-z])/g, "$1 &times; $2");

    return s;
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
    formatMath: formatMath,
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
