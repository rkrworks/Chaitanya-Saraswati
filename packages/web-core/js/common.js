(function () {
  const STORAGE_KEY = "cs_progress_v1";
  const THEME_KEY = "cs_theme_v1";
  const PREFS_KEY = "cs_prefs_v1";
  const POMO_KEY = "cs_pomo_state_v1";

  function getRootPrefix() {
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) {
      const href = icon.getAttribute("href") || "";
      if (href.indexOf("../") === 0) return "../";
    }
    return location.pathname.indexOf("/pages/") !== -1 ? "../" : "";
  }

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
    s = s.replace(/\b(n|N|C|E|V|R|P|L|k|x|y)([0-4])\b/g, function (_, base, digit) {
      return base + '<sub class="m-sub">' + digit + '</sub>';
    });

    s = s.replace(/\bpartial\b/g, "&part;")
      .replace(/\bhbar\b/g, "&#8463;")
      .replace(/\bDelta\b/g, "&Delta;")
      .replace(/\bdelta\b/g, "&delta;")
      .replace(/\bnabla\b/g, "&nabla;")
      .replace(/\blambda\b/g, "&lambda;")
      .replace(/\btheta\b/g, "&theta;")
      .replace(/\balpha\b/g, "&alpha;")
      .replace(/\bbeta\b/g, "&beta;")
      .replace(/\bgamma\b/g, "&gamma;")
      .replace(/\bsigma\b/g, "&sigma;")
      .replace(/\bomega\b/g, "&omega;")
      .replace(/\bepsilon\b/g, "&varepsilon;")
      .replace(/\bkappa\b/g, "&kappa;")
      .replace(/\bphi\b/g, "&phi;")
      .replace(/\bpsi\b/g, "&psi;")
      .replace(/\brho\b/g, "&rho;")
      .replace(/\bpi\b/g, "&pi;")
      .replace(/\bmu\b/g, "&mu;")
      .replace(/\bnu\b/g, "&nu;")
      .replace(/\beta\b/g, "&eta;")
      .replace(/\binfinity\b/g, "&infin;")
      .replace(/\+inf\b/g, "+&infin;")
      .replace(/-inf\b/g, "&minus;&infin;")
      .replace(/\bintegral\(/g, "&int;(")
      .replace(/\bint\s+/g, "&int; ")
      .replace(/\bAngstrom\b/g, "&Aring;")
      .replace(/\bdeg\b/g, "&deg;")
      .replace(/\bk-ohm\b/g, "k&Omega;")
      .replace(/\bohm\b/g, "&Omega;")
      .replace(/\buA\b/g, "&mu;A")
      .replace(/\buW\b/g, "&mu;W")
      .replace(/\bus\b/g, "&mu;s")
      .replace(/\blog10\b/g, 'log<sub class="m-sub">10</sub>')
      .replace(/\+\/-/g, "&plusmn;")
      .replace(/&lt;=/g, "&le;")
      .replace(/&gt;=/g, "&ge;")
      .replace(/!=/g, "&ne;")
      .replace(/=&gt;/g, "&rArr;")
      .replace(/-&gt;/g, "&rarr;")
      .replace(/(\s)~(\s?[0-9])/g, "$1&approx;$2")
      .replace(/(\d|\b)\s*\*\s*(\d|&|[A-Za-z])/g, "$1 &times; $2");

    return s;
  }

  function defaultProgress() {
    return {
      schemaVersion: 3,
      completedUnits: {},
      completedExperiments: {},
      readMaterials: {},
      quizAttempts: [],
      revisionAttempts: [],
      selectedBranch: "IT",
      notes: {},
      bookmarks: {},
      flashcards: {},
      flaggedMcqs: {},
      pyqStatus: {},
      pomodoro: { totalMinutes: 0, byCourse: {}, sessions: [] },
      streak: { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
      recentHistory: [],
      examDates: {},
      studyPlan: { days: 7, created: "", items: [] },
      studentProfile: { name: "", roll: "" },
      mistakeVault: {},
      daily5: {},
      lastBackupAt: ""
    };
  }

  function migrateProgress(parsed) {
    const base = defaultProgress();
    if (!parsed || typeof parsed !== "object") return base;
    const merged = Object.assign({}, base, parsed);
    merged.schemaVersion = 3;
    merged.completedUnits = parsed.completedUnits && typeof parsed.completedUnits === "object" ? parsed.completedUnits : {};
    merged.completedExperiments = parsed.completedExperiments && typeof parsed.completedExperiments === "object" ? parsed.completedExperiments : {};
    merged.readMaterials = parsed.readMaterials && typeof parsed.readMaterials === "object" ? parsed.readMaterials : {};
    merged.quizAttempts = Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [];
    merged.revisionAttempts = Array.isArray(parsed.revisionAttempts) ? parsed.revisionAttempts : [];
    merged.selectedBranch = parsed.selectedBranch || "IT";
    merged.notes = parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {};
    merged.bookmarks = parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {};
    merged.flashcards = parsed.flashcards && typeof parsed.flashcards === "object" ? parsed.flashcards : {};
    merged.flaggedMcqs = parsed.flaggedMcqs && typeof parsed.flaggedMcqs === "object" ? parsed.flaggedMcqs : {};
    merged.pyqStatus = parsed.pyqStatus && typeof parsed.pyqStatus === "object" ? parsed.pyqStatus : {};
    merged.pomodoro = Object.assign({ totalMinutes: 0, byCourse: {}, sessions: [] }, parsed.pomodoro || {});
    merged.streak = Object.assign({ current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} }, parsed.streak || {});
    merged.recentHistory = Array.isArray(parsed.recentHistory) ? parsed.recentHistory : [];
    merged.examDates = parsed.examDates && typeof parsed.examDates === "object" ? parsed.examDates : {};
    merged.studyPlan = Object.assign({ days: 7, created: "", items: [] }, parsed.studyPlan || {});
    merged.studentProfile = Object.assign({ name: "", roll: "" }, parsed.studentProfile || {});
    merged.mistakeVault = parsed.mistakeVault && typeof parsed.mistakeVault === "object" ? parsed.mistakeVault : {};
    merged.daily5 = parsed.daily5 && typeof parsed.daily5 === "object" ? parsed.daily5 : {};
    merged.lastBackupAt = parsed.lastBackupAt || "";
    return merged;
  }

  function getProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return migrateProgress(JSON.parse(raw));
    } catch (e) {
      reportError("storage:read-progress", e);
    }
    return defaultProgress();
  }

  const diagErrors = [];
  const diagNotified = {};
  if (typeof window !== "undefined") {
    window.CSDiagnostics = {
      errors: diagErrors,
      maxEntries: 50,
      clear: function () { diagErrors.length = 0; }
    };
  }

  function reportError(scope, err) {
    const sc = String(scope || "runtime");
    const msg = err && err.message ? String(err.message) : String(err || "Unexpected error");
    if (diagErrors.length >= 50) diagErrors.shift();
    diagErrors.push({ scope: sc, message: msg, ts: new Date().toISOString() });
    if (!diagNotified[sc]) {
      diagNotified[sc] = true;
      if (typeof document !== "undefined" && document.body) {
        toast("Notice (" + sc + "): " + msg);
      }
    }
  }

  function showStorageWarning(msg) {
    const main = document.getElementById("main");
    if (!main || document.getElementById("storageBanner")) return;
    const div = document.createElement("div");
    div.id = "storageBanner";
    div.className = "wrap no-print";
    div.style.marginTop = "16px";
    div.innerHTML = '<div class="callout callout--warn" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
      '<span>' + escapeHtml(msg) + '</span>' +
      '<a class="btn btn--sm btn--secondary" href="' + getRootPrefix() + 'pages/progress.html">Open Backup Controls</a>' +
    '</div>';
    main.insertBefore(div, main.firstChild);
  }

  function saveProgress(data, skipSync) {
    try {
      const migrated = migrateProgress(data);
      const payload = JSON.stringify(migrated);
      localStorage.setItem(STORAGE_KEY, payload);
      if (window.CSPlatform && window.CSPlatform.storage) {
        window.CSPlatform.storage.setItem(STORAGE_KEY, payload);
      }
      if (payload.length > 4000000) {
        showStorageWarning("Local storage is above 80% capacity. Export a JSON backup from Progress Dashboard.");
      }
      if (!skipSync) {
        window.dispatchEvent(new CustomEvent("cs:progress-saved", { detail: migrated }));
      }
      return true;
    } catch (e) {
      reportError("storage:save-progress", e);
      if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
        showStorageWarning("Browser storage quota exceeded. Please export your progress JSON and clear old quiz history.");
      } else {
        showStorageWarning("Could not write study progress to browser storage.");
      }
      return false;
    }
  }

  function todayStr(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function recordActivity(p) {
    const today = todayStr();
    if (!p.streak) p.streak = { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} };
    p.streak.dailyLog[today] = (p.streak.dailyLog[today] || 0) + 1;
    if (p.streak.lastDate === today) return;
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yStr = todayStr(yest);
    p.streak.current = p.streak.lastDate === yStr ? (p.streak.current || 0) + 1 : 1;
    if (p.streak.current > (p.streak.longest || 0)) p.streak.longest = p.streak.current;
    p.streak.lastDate = today;
  }

  function toggleUnitComplete(courseCode, unitNum) {
    const p = getProgress();
    const key = courseCode + "-U" + unitNum;
    if (p.completedUnits[key]) {
      delete p.completedUnits[key];
    } else {
      p.completedUnits[key] = new Date().toISOString();
      recordActivity(p);
    }
    saveProgress(p);
    if (window.CSPlatform && window.CSPlatform.haptic) {
      window.CSPlatform.haptic("light");
    }
    announce("Unit " + unitNum + (p.completedUnits[key] ? " marked complete." : " marked incomplete."));
    return !!p.completedUnits[key];
  }

  function isUnitComplete(courseCode, unitNum) {
    return !!getProgress().completedUnits[courseCode + "-U" + unitNum];
  }

  function toggleExperimentComplete(courseCode, expNo) {
    const p = getProgress();
    const key = courseCode + "-E" + expNo;
    if (p.completedExperiments[key]) delete p.completedExperiments[key];
    else {
      p.completedExperiments[key] = new Date().toISOString();
      recordActivity(p);
    }
    saveProgress(p);
    return !!p.completedExperiments[key];
  }

  function isExperimentComplete(courseCode, expNo) {
    return !!getProgress().completedExperiments[courseCode + "-E" + expNo];
  }

  function toggleMaterialRead(matId) {
    const p = getProgress();
    if (p.readMaterials[matId]) {
      delete p.readMaterials[matId];
    } else {
      p.readMaterials[matId] = new Date().toISOString();
      recordActivity(p);
    }
    saveProgress(p);
    announce(p.readMaterials[matId] ? "Material marked read." : "Material marked unread.");
    return !!p.readMaterials[matId];
  }

  function isMaterialRead(matId) {
    return !!getProgress().readMaterials[matId];
  }

  function recordQuizAttempt(entry) {
    const p = getProgress();
    p.quizAttempts.unshift(entry);
    if (p.quizAttempts.length > 120) p.quizAttempts.length = 120;
    recordActivity(p);
    saveProgress(p);
  }

  function recordRevisionAttempt(entry) {
    const p = getProgress();
    p.revisionAttempts.unshift(entry);
    if (p.revisionAttempts.length > 60) p.revisionAttempts.length = 60;
    recordActivity(p);
    saveProgress(p);
  }

  function recordMistake(item) {
    if (!item || !item.id) return;
    const p = getProgress();
    const cur = p.mistakeVault[item.id] || {};
    const now = Date.now();
    p.mistakeVault[item.id] = {
      id: item.id,
      course: item.course || cur.course || "",
      unit: Number(item.unit || cur.unit || 1),
      topic: item.topic || cur.topic || "",
      question: item.question || cur.question || "",
      options: Array.isArray(item.options) ? item.options.slice(0, 4) : (cur.options || []),
      answer: typeof item.answer === "number" ? item.answer : (cur.answer || 0),
      explanation: item.explanation || cur.explanation || "",
      tag: cur.tag || "Concept",
      streak: 0,
      misses: (cur.misses || 0) + 1,
      intervalDays: 1,
      nextDueTs: now + 86400000,
      lastMissedAt: new Date(now).toISOString()
    };
    saveProgress(p);
  }

  function tagMistake(qid, tag) {
    const valid = tag === "Formula" || tag === "Concept" || tag === "Silly Mistake" ? tag : "Concept";
    const p = getProgress();
    if (!p.mistakeVault[qid]) return;
    p.mistakeVault[qid].tag = valid;
    saveProgress(p);
  }

  function reviewMistake(qid, correct, nextDays) {
    const p = getProgress();
    const cur = p.mistakeVault[qid];
    if (!cur) return { graduated: false };
    const now = Date.now();
    if (correct) {
      cur.streak = (cur.streak || 0) + 1;
      if (cur.streak >= 2) {
        delete p.mistakeVault[qid];
        recordActivity(p);
        saveProgress(p);
        toast("Graduated " + qid + " out of Mistake Vault!");
        return { graduated: true };
      }
      const days = nextDays || 3;
      cur.intervalDays = days;
      cur.nextDueTs = now + days * 86400000;
    } else {
      cur.streak = 0;
      cur.misses = (cur.misses || 0) + 1;
      cur.intervalDays = 1;
      cur.nextDueTs = now + 86400000;
      cur.lastMissedAt = new Date(now).toISOString();
    }
    recordActivity(p);
    saveProgress(p);
    return { graduated: false, entry: cur };
  }

  function toggleBookmark(key) {
    const p = getProgress();
    if (p.bookmarks[key]) delete p.bookmarks[key];
    else p.bookmarks[key] = new Date().toISOString();
    saveProgress(p);
    const active = !!p.bookmarks[key];
    toast(active ? "Added to bookmarks" : "Removed from bookmarks");
    return active;
  }

  function isBookmarked(key) {
    return !!getProgress().bookmarks[key];
  }

  function getCourseCompletion(courseCode) {
    const p = getProgress();
    let total = 0;
    const uData = window.CS_DATA && window.CS_DATA.units && window.CS_DATA.units[courseCode];
    if (uData && uData.units) {
      total = uData.units.length;
    } else if (window.CS_DATA && window.CS_DATA.courses && window.CS_DATA.courses.courses) {
      const c = window.CS_DATA.courses.courses.find(function (x) { return x.code === courseCode; });
      total = c ? (c.unitCount || (c.type === "Theory" ? 5 : 2)) : 0;
    }
    let done = 0;
    for (let i = 1; i <= total; i++) {
      if (p.completedUnits[courseCode + "-U" + i]) done++;
    }
    return { done: done, total: total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function getCourseReadiness(courseCode) {
    const comp = getCourseCompletion(courseCode);
    const p = getProgress();
    const quizzes = p.quizAttempts.filter(function (a) { return a.course === courseCode; });
    const revs = p.revisionAttempts.filter(function (a) { return a.course === courseCode; });
    const avgQuiz = quizzes.length ? Math.round(quizzes.reduce(function (s, a) { return s + a.pct; }, 0) / quizzes.length) : 0;
    const bestRev = revs.length ? Math.max.apply(null, revs.map(function (a) { return a.pct; })) : 0;
    const score = Math.round(comp.pct * 0.4 + avgQuiz * 0.35 + bestRev * 0.25);
    let nextAction = "Study Unit 1 notes";
    if (comp.done < comp.total) nextAction = "Complete remaining " + (comp.total - comp.done) + " unit(s)";
    else if (!quizzes.length) nextAction = "Take a Unit MCQ Quiz";
    else if (!revs.length) nextAction = "Attempt Full-Syllabus Revision Test";
    else if (score < 75) nextAction = "Retry missed topics in MCQ / Revision";
    else nextAction = "Exam ready — review Quick Glance";
    return { score: score, compPct: comp.pct, avgQuiz: avgQuiz, bestRev: bestRev, nextAction: nextAction };
  }

  function getUnitSlotList() {
    if (window.CS_DATA && window.CS_DATA.courses && window.CS_DATA.courses.courses) {
      const list = [];
      window.CS_DATA.courses.courses.forEach(function (c) {
        const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
        for (let i = 1; i <= count; i++) list.push(c.code + "-U" + i);
      });
      return list;
    }
    return [
      "26MTC01-U1","26MTC01-U2","26MTC01-U3","26MTC01-U4","26MTC01-U5",
      "26PYC01-U1","26PYC01-U2","26PYC01-U3","26PYC01-U4","26PYC01-U5",
      "26CSC01-U1","26CSC01-U2","26CSC01-U3","26CSC01-U4","26CSC01-U5",
      "26EGC01-U1","26EGC01-U2","26EGC01-U3","26EGC01-U4","26EGC01-U5",
      "26ECC40-U1","26ECC40-U2","26ECC40-U3","26ECC40-U4","26ECC40-U5",
      "26PYC02-U1","26PYC02-U2","26EGC02-U1","26EGC02-U2","26CSC02-U1",
      "26CSC02-U2","26MEC02-U1","26MEC02-U2","26ECC41-U1","26ECC41-U2"
    ];
  }

  function encodeSyncCode() {
    const p = getProgress();
    const slots = getUnitSlotList();
    let mask = 0;
    for (let i = 0; i < slots.length; i++) {
      if (p.completedUnits[slots[i]]) mask += Math.pow(2, i);
    }
    return "CS1-" + mask.toString(36).toUpperCase().padStart(7, "0");
  }

  function decodeSyncCode(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!/^CS1-[0-9A-Z]{1,8}$/.test(clean)) return null;
    const val = parseInt(clean.slice(4), 36);
    if (!isFinite(val) || val < 0) return null;
    const slots = getUnitSlotList();
    const restored = [];
    let rem = val;
    for (let i = 0; i < slots.length; i++) {
      if (rem % 2 === 1) restored.push(slots[i]);
      rem = Math.floor(rem / 2);
    }
    return restored;
  }

  function applyTheme(theme) {
    const valid = theme === "dark" || theme === "high-contrast" ? theme : "light";
    document.documentElement.setAttribute("data-theme", valid);
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch (e) {
      reportError("storage:theme", e);
      showStorageWarning("Could not save theme preference to browser storage.");
    }
    const btn = document.getElementById("themeToggle");
    if (btn) {
      const next = valid === "light" ? "dark" : (valid === "dark" ? "high-contrast" : "light");
      btn.setAttribute("aria-label", "Switch theme (current: " + valid + ", next: " + next + ")");
      btn.textContent = valid === "light" ? "Dark" : (valid === "dark" ? "Contrast" : "Light");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", valid === "dark" ? "#12191c" : "#faf7f2");
    }
    if (window.CSPlatform && window.CSPlatform.syncStatusBar) {
      window.CSPlatform.syncStatusBar(valid);
    }
  }

  function initTheme() {
    let saved = "";
    try {
      const s = localStorage.getItem(THEME_KEY);
      if (s === "dark" || s === "light" || s === "high-contrast") saved = s;
    } catch (e) {
      reportError("storage:read-theme", e);
    }
    if (!saved) {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      saved = prefersDark ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", saved);
    applyTheme(saved);
  }

  function getPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return Object.assign({ fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false }, JSON.parse(raw));
    } catch (e) {
      reportError("storage:read-prefs", e);
    }
    return { fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false };
  }

  function applyPrefs(prefs) {
    const p = Object.assign({ fontScale: "md", dyslexia: false, reduceMotion: false, density: "comfortable", focusMode: false }, prefs || getPrefs());
    document.documentElement.setAttribute("data-font-scale", p.fontScale);
    document.documentElement.setAttribute("data-dyslexia", p.dyslexia ? "true" : "false");
    document.documentElement.setAttribute("data-reduce-motion", p.reduceMotion ? "true" : "false");
    document.documentElement.setAttribute("data-density", p.density);
    document.documentElement.setAttribute("data-focus-mode", p.focusMode ? "true" : "false");
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch (e) {
      reportError("storage:prefs", e);
      showStorageWarning("Could not save reading preferences to browser storage.");
    }
    const focusChk = document.getElementById("prefFocusMode");
    if (focusChk) focusChk.checked = !!p.focusMode;
  }

  function toggleFocusMode(forceVal) {
    const p = getPrefs();
    p.focusMode = typeof forceVal === "boolean" ? forceVal : !p.focusMode;
    applyPrefs(p);
    toast(p.focusMode ? "Focus Reading Mode enabled" : "Focus Reading Mode off");
    return p.focusMode;
  }

  let liveEl = null;
  function announce(msg) {
    if (!liveEl) {
      liveEl = document.getElementById("csLiveRegion");
      if (!liveEl) {
        liveEl = document.createElement("div");
        liveEl.id = "csLiveRegion";
        liveEl.className = "sr-only";
        liveEl.setAttribute("aria-live", "polite");
        liveEl.setAttribute("aria-atomic", "true");
        document.body.appendChild(liveEl);
      }
    }
    liveEl.textContent = "";
    setTimeout(function () { liveEl.textContent = msg; }, 20);
  }

  function toast(msg) {
    let host = document.getElementById("csToastHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "csToastHost";
      host.className = "toast-container no-print";
      document.body.appendChild(host);
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = msg;
    host.appendChild(el);
    announce(msg);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2500);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast((label || "Text") + " copied to clipboard");
      }).catch(function () { fallbackCopy(text, label); });
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast((label || "Text") + " copied");
    } catch (e) {
      toast("Copy failed — select manually");
    }
    document.body.removeChild(ta);
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + "m " + (s < 10 ? "0" : "") + s + "s";
  }

  function editDistLe1(a, b) {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return 2;
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; }
      else {
        diffs++;
        if (diffs > 1) return 2;
        if (la > lb) i++;
        else if (lb > la) j++;
        else { i++; j++; }
      }
    }
    if (i < la || j < lb) diffs++;
    return diffs;
  }

  function fuzzyScore(text, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return 0;
    if (text.indexOf(q) !== -1) return 100 - Math.min(40, text.indexOf(q));
    const tokens = q.split(/\s+/).filter(function (t) { return t.length >= 2; });
    if (!tokens.length) return 0;
    const words = text.split(/[^a-z0-9]+/);
    let score = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (text.indexOf(tok) !== -1) {
        score += 30;
        continue;
      }
      if (tok.length >= 4) {
        let matched = false;
        for (let w = 0; w < words.length; w++) {
          if (Math.abs(words[w].length - tok.length) <= 1 && editDistLe1(words[w], tok) <= 1) {
            score += 18;
            matched = true;
            break;
          }
        }
        if (!matched) return 0;
      } else {
        return 0;
      }
    }
    return score;
  }

  function highlightMatch(text, query) {
    const raw = String(text == null ? "" : text);
    const tokens = String(query || "").trim().split(/\s+/).filter(function (t) { return t.length >= 2; });
    if (!tokens.length) return escapeHtml(raw);
    const escapedTokens = tokens.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    const rx = new RegExp("(" + escapedTokens.join("|") + ")", "ig");
    let out = "";
    let last = 0;
    raw.replace(rx, function (match, _, offset) {
      out += escapeHtml(raw.slice(last, offset)) + "<mark>" + escapeHtml(match) + "</mark>";
      last = offset + match.length;
      return match;
    });
    out += escapeHtml(raw.slice(last));
    return out;
  }

  let dataPromise = null;
  let searchIndexCache = null;

  function fetchJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
      return r.json();
    });
  }

  function loadData() {
    if (dataPromise) return dataPromise;
    const root = getRootPrefix();

    if (window.CS_DATA) {
      dataPromise = Promise.resolve(window.CS_DATA);
      return dataPromise;
    }

    if (location.protocol === "file:") {
      dataPromise = new Promise(function (resolve, reject) {
        const s = document.createElement("script");
        s.src = root + "data/bundle.js";
        s.onload = function () { resolve(window.CS_DATA); };
        s.onerror = function () { reject(new Error("Failed to load data/bundle.js")); };
        document.head.appendChild(s);
      });
      return dataPromise;
    }

    const page = document.body.getAttribute("data-page") || "home";
    const courseCode = document.body.getAttribute("data-course") || "";

    window.CS_DATA = { courses: null, pyq: null, materials: null, units: {}, mcq: {}, revision: {} };

    const jobs = [
      fetchJson(root + "data/courses.json").then(function (d) { window.CS_DATA.courses = d; })
    ];

    if (page === "subject" && courseCode) {
      jobs.push(fetchJson(root + "data/units/" + courseCode + ".json").then(function (d) { window.CS_DATA.units[courseCode] = d; }));
      jobs.push(fetchJson(root + "data/mcq/" + courseCode + ".json").then(function (d) { window.CS_DATA.mcq[courseCode] = d; }));
      jobs.push(fetchJson(root + "data/revision/" + courseCode + ".json").then(function (d) { window.CS_DATA.revision[courseCode] = d; }));
      jobs.push(fetchJson(root + "data/materials/index.json").then(function (d) { window.CS_DATA.materials = d; }).catch(function (err) {
        window.CS_DATA.materials = { totalFiles: 0, materials: [] };
        reportError("data:materials", err);
      }));
    } else if (page === "home" || page === "pyq" || page === "progress") {
      jobs.push(fetchJson(root + "data/pyq/index.json").then(function (d) { window.CS_DATA.pyq = d; }));
    } else if (page === "materials") {
      jobs.push(fetchJson(root + "data/materials/index.json").then(function (d) { window.CS_DATA.materials = d; }));
    }

    dataPromise = Promise.all(jobs).then(function () {
      if (page === "quick-glance" || page === "studio" || page === "cram") {
        const list = window.CS_DATA.courses.courses;
        return Promise.all(list.map(function (c) {
          const p1 = fetchJson(root + "data/units/" + c.code + ".json").then(function (d) { window.CS_DATA.units[c.code] = d; });
          const p2 = page === "studio" ? fetchJson(root + "data/mcq/" + c.code + ".json").then(function (d) { window.CS_DATA.mcq[c.code] = d; }) : Promise.resolve();
          return Promise.all([p1, p2]);
        })).then(function () { return window.CS_DATA; });
      }
      return window.CS_DATA;
    });

    return dataPromise;
  }

  function ensureUnitLoaded(code) {
    if (window.CS_DATA && window.CS_DATA.units && window.CS_DATA.units[code]) {
      return Promise.resolve(window.CS_DATA.units[code]);
    }
    const root = getRootPrefix();
    return fetchJson(root + "data/units/" + code + ".json").then(function (d) {
      window.CS_DATA.units[code] = d;
      return d;
    });
  }

  function ensureMcqLoaded(code) {
    if (window.CS_DATA && window.CS_DATA.mcq && window.CS_DATA.mcq[code]) {
      return Promise.resolve(window.CS_DATA.mcq[code]);
    }
    const root = getRootPrefix();
    return fetchJson(root + "data/mcq/" + code + ".json").then(function (d) {
      if (!window.CS_DATA) window.CS_DATA = { courses: null, pyq: null, materials: null, units: {}, mcq: {}, revision: {} };
      window.CS_DATA.mcq[code] = d;
      return d;
    });
  }

  function ensureSearchIndex() {
    if (searchIndexCache) return Promise.resolve(searchIndexCache);
    const root = getRootPrefix();
    if (location.protocol !== "file:") {
      return fetchJson(root + "data/search-index.json").then(function (items) {
        searchIndexCache = items;
        return items;
      }).catch(function () {
        return buildFallbackIndex();
      });
    }
    return loadData().then(buildFallbackIndex);
  }

  function buildFallbackIndex() {
    if (searchIndexCache) return searchIndexCache;
    const d = window.CS_DATA;
    if (!d || !d.courses) return [];
    const items = [];
    d.courses.courses.forEach(function (c) {
      items.push({ k: "Course", c: c.code, t: c.code + " — " + c.title, x: (c.code + " " + c.title + " " + c.objectives.join(" ")).toLowerCase(), h: "pages/" + c.code + ".html" });
      const uData = d.units[c.code];
      if (uData && uData.units) {
        uData.units.forEach(function (u) {
          items.push({ k: "Unit", c: c.code, t: c.code + " · " + u.title, x: (c.code + " " + u.title + " " + u.syllabusTopics + " " + u.summary).toLowerCase(), h: "pages/" + c.code + ".html#unit-" + u.unit });
          (u.questionBank || []).forEach(function (q) {
            items.push({ k: "Question", c: c.code, t: q.question, x: (c.code + " " + q.id + " " + q.question + " " + q.hint).toLowerCase(), h: "pages/" + c.code + ".html#qb-" + q.id });
          });
        });
      }
      if (uData && uData.experiments) {
        uData.experiments.forEach(function (ex) {
          items.push({ k: "Lab", c: c.code, t: c.code + " Exp " + ex.no + ": " + ex.title, x: (c.code + " exp " + ex.no + " " + ex.title + " " + ex.procedure).toLowerCase(), h: "pages/" + c.code + ".html#exp-" + ex.no });
        });
      }
      const mData = d.mcq[c.code];
      if (mData && mData.questions) {
        mData.questions.forEach(function (q) {
          items.push({ k: "MCQ", c: c.code, t: q.question, x: (c.code + " " + q.topic + " " + q.question + " " + q.explanation).toLowerCase(), h: "pages/" + c.code + ".html#mcq-" + q.id });
        });
      }
    });
    if (d.pyq) {
      (d.pyq.officialPapers || []).forEach(function (p) {
        items.push({ k: "PYQ", c: p.course, t: p.title + " (" + p.regulation + " · " + p.session + ")", x: (p.course + " " + p.legacyCode + " " + p.title + " " + p.mappedUnits).toLowerCase(), h: "pages/pyq.html?paper=" + p.id });
      });
      (d.pyq.samplePapers || []).forEach(function (s) {
        const qs = (s.partA || []).concat(s.partB || []).join(" ");
        items.push({ k: "Sample Paper", c: s.course, t: s.title, x: (s.course + " " + s.title + " " + qs).toLowerCase(), h: "pages/pyq.html#" + s.id });
      });
    }
    if (d.materials && d.materials.materials) {
      d.materials.materials.forEach(function (m) {
        items.push({ k: m.category || "Material", c: m.course, t: m.title + " (" + m.format + ")", x: (m.course + " " + m.unit + " " + m.topic + " " + m.title + " " + m.fileName).toLowerCase(), h: "pages/materials.html?id=" + encodeURIComponent(m.id) });
      });
    }
    searchIndexCache = items;
    return items;
  }

  function whenReady(cb) {
    loadData().then(function () { cb(window.CS_DATA); }).catch(function () { cb(window.CS_DATA); });
  }

  function getPomoState() {
    try {
      const raw = localStorage.getItem(POMO_KEY);
      if (raw) return Object.assign({ mode: "focus", running: false, endTs: 0, remainingSec: 1500, course: "26MTC01" }, JSON.parse(raw));
    } catch (e) {
      reportError("storage:read-pomodoro", e);
    }
    return { mode: "focus", running: false, endTs: 0, remainingSec: 1500, course: document.body.getAttribute("data-course") || "26MTC01" };
  }

  function savePomoState(st) {
    try {
      localStorage.setItem(POMO_KEY, JSON.stringify(st));
    } catch (e) {
      reportError("storage:pomodoro", e);
      showStorageWarning("Could not save Pomodoro timer state to browser storage.");
    }
  }

  let pomoTick = null;
  let deferredInstallPrompt = null;
  function isIosSafariNotStandalone() {
    const ua = navigator.userAgent || "";
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    return isIos && !isStandalone;
  }

  function renderInstallContainers() {
    document.querySelectorAll("[data-install-slot]").forEach(function (slot) {
      if (deferredInstallPrompt) {
        slot.hidden = false;
        slot.innerHTML =
          '<div class="callout callout--ok" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<span><strong>Install Chaitanya Saraswati App</strong><br><span class="muted" style="font-size:0.875rem">Add to home screen for fast, full-screen offline study.</span></span>' +
            '<div class="row-wrap">' +
              '<button type="button" class="btn btn--sm btn--primary" data-trigger-pwa-install>Install App</button>' +
              '<button type="button" class="btn btn--sm btn--secondary" data-dismiss-pwa-install>Dismiss</button>' +
            '</div>' +
          '</div>';
      } else if (isIosSafariNotStandalone()) {
        slot.hidden = false;
        slot.innerHTML = '<div class="callout" style="font-size:0.875rem">Tap <strong>Share &rarr; Add to Home Screen</strong> in Safari for full-screen offline reading.</div>';
      } else {
        slot.hidden = true;
      }
    });
    document.querySelectorAll("[data-trigger-pwa-install]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function () {
          deferredInstallPrompt = null;
          renderInstallContainers();
        }).catch(function (err) {
          deferredInstallPrompt = null;
          reportError("pwa:install", err);
        });
      });
    });
    document.querySelectorAll("[data-dismiss-pwa-install]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const slot = btn.closest("[data-install-slot]");
        if (slot) slot.hidden = true;
      });
    });
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    renderInstallContainers();
  });

  function initHeaderTools() {
    const actions = document.querySelector(".nav-actions");
    if (!actions) return;

    const kLabel = window.CSPlatform ? window.CSPlatform.shortcutLabel("K") : "Ctrl+K";
    const cmdBtn = document.createElement("button");
    cmdBtn.type = "button";
    cmdBtn.id = "cmdkTrigger";
    cmdBtn.className = "icon-btn";
    cmdBtn.setAttribute("aria-label", "Open search palette (" + kLabel + ")");
    cmdBtn.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5" stroke-linecap="round"/></svg>' +
      '<span class="hide-xs">Search</span>' +
      '<span class="mono hide-xs" style="font-size:0.75rem;opacity:0.75">' + escapeHtml(kLabel) + '</span>';

    const pomoBtn = document.createElement("button");
    pomoBtn.type = "button";
    pomoBtn.id = "pomoTrigger";
    pomoBtn.className = "icon-btn hide-xs";
    pomoBtn.setAttribute("aria-label", "Pomodoro study timer");
    pomoBtn.setAttribute("aria-expanded", "false");
    pomoBtn.textContent = "25:00";

    const dispBtn = document.createElement("button");
    dispBtn.type = "button";
    dispBtn.id = "displayTrigger";
    dispBtn.className = "icon-btn";
    dispBtn.setAttribute("aria-label", "Reader and accessibility settings");
    dispBtn.setAttribute("aria-expanded", "false");
    dispBtn.textContent = "Aa";

    const themeBtn = document.getElementById("themeToggle");
    actions.insertBefore(cmdBtn, themeBtn);
    actions.insertBefore(pomoBtn, themeBtn);
    actions.insertBefore(dispBtn, themeBtn);

    const prefs = getPrefs();
    const prof = getProgress().studentProfile || { name: "", roll: "" };
    const popover = document.createElement("div");
    popover.id = "displayPopover";
    popover.className = "popover-panel no-print";
    popover.setAttribute("role", "region");
    popover.setAttribute("aria-label", "Display settings");
    popover.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center"><strong>Display &amp; Reader</strong><button type="button" id="closeDispBtn" class="btn btn--sm btn--secondary">Close</button></div>' +
      '<div><div class="muted" style="font-size:0.8125rem;margin-bottom:4px">Theme</div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm btn--secondary" data-set-theme="light">Light</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-set-theme="dark">Dark</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-set-theme="high-contrast">AAA</button>' +
        '</div>' +
      '</div>' +
      '<div><div class="muted" style="font-size:0.8125rem;margin-bottom:4px">Text Scale</div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm btn--secondary" data-font="sm">A-</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-font="md">A</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-font="lg">A+</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-font="xl">A++</button>' +
        '</div>' +
      '</div>' +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefFocusMode"' + (prefs.focusMode ? " checked" : "") + '><span>Focus Reading Mode</span></label>' +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefDyslexia"' + (prefs.dyslexia ? " checked" : "") + '><span>Dyslexia spacing mode</span></label>' +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefMotion"' + (prefs.reduceMotion ? " checked" : "") + '><span>Reduce motion</span></label>' +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefCompact"' + (prefs.density === "compact" ? " checked" : "") + '><span>Compact card density</span></label>' +
      '<div style="border-top:1px solid var(--line);padding-top:8px">' +
        '<div class="muted" style="font-size:0.8125rem;margin-bottom:4px">Print Header (Local Only)</div>' +
        '<input type="text" id="profRollInput" class="text-input" placeholder="Roll No (e.g. 160126737001)" value="' + escapeHtml(prof.roll) + '" style="margin-bottom:6px">' +
        '<input type="text" id="profNameInput" class="text-input" placeholder="Student Name" value="' + escapeHtml(prof.name) + '">' +
      '</div>' +
      '<button type="button" id="openShortcutsBtn" class="btn btn--sm btn--secondary">Keyboard Shortcuts (?)</button>';
    actions.appendChild(popover);

    const pomoPopover = document.createElement("div");
    pomoPopover.id = "pomoPopover";
    pomoPopover.className = "popover-panel no-print";
    pomoPopover.setAttribute("role", "region");
    pomoPopover.setAttribute("aria-label", "Pomodoro timer");
    pomoPopover.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center"><strong>Pomodoro Focus Timer</strong><button type="button" id="closePomoBtn" class="btn btn--sm btn--secondary">Close</button></div>' +
      '<div id="pomoClock" class="stat-val" style="text-align:center">25:00</div>' +
      '<div id="pomoModeLabel" class="muted" style="text-align:center;font-size:0.875rem">Focus Session (25m)</div>' +
      '<label class="muted" style="font-size:0.8125rem" for="pomoCourseSel">Course</label>' +
      '<select id="pomoCourseSel" class="select-input">' +
        ["26MTC01","26PYC01","26CSC01","26EGC01","26ECC40","26PYC02","26EGC02","26CSC02","26MEC02","26ECC41"].map(function (c) {
          return '<option value="' + c + '">' + c + '</option>';
        }).join("") +
      '</select>' +
      '<div class="row-wrap">' +
        '<button type="button" id="pomoStartBtn" class="btn btn--sm btn--primary" style="flex:1">Start</button>' +
        '<button type="button" id="pomoResetBtn" class="btn btn--sm btn--secondary">Reset</button>' +
        '<button type="button" id="pomoModeBtn" class="btn btn--sm btn--secondary">5m Break</button>' +
      '</div>';
    actions.appendChild(pomoPopover);

    function renderPomo() {
      const st = getPomoState();
      let rem = st.remainingSec;
      if (st.running && st.endTs) {
        rem = Math.max(0, Math.ceil((st.endTs - Date.now()) / 1000));
        if (rem <= 0) {
          const mins = st.mode === "focus" ? 25 : 0;
          st.running = false;
          st.remainingSec = st.mode === "focus" ? 300 : 1500;
          st.mode = st.mode === "focus" ? "break" : "focus";
          savePomoState(st);
          if (mins > 0) {
            const prog = getProgress();
            prog.pomodoro.totalMinutes = (prog.pomodoro.totalMinutes || 0) + mins;
            prog.pomodoro.byCourse[st.course] = (prog.pomodoro.byCourse[st.course] || 0) + mins;
            prog.pomodoro.sessions.unshift({ course: st.course, minutes: mins, date: new Date().toISOString() });
            if (prog.pomodoro.sessions.length > 50) prog.pomodoro.sessions.length = 50;
            saveProgress(prog);
            toast("Logged " + mins + " focus minutes for " + st.course);
            if (window.CSPlatform && window.CSPlatform.scheduleReminder) {
              window.CSPlatform.scheduleReminder({
                id: 101,
                title: "Focus Sprint Complete (" + st.course + ")",
                body: "Logged " + mins + " minutes. Take a 5-minute break."
              });
            }
          }
          rem = st.remainingSec;
        }
      }
      const mm = String(Math.floor(rem / 60)).padStart(2, "0");
      const ss = String(rem % 60).padStart(2, "0");
      const label = mm + ":" + ss;
      pomoBtn.textContent = st.running ? label : (st.mode === "focus" ? label : "Break " + label);
      if (window.CSPlatform && window.CSPlatform.updateTrayPomodoro) {
        window.CSPlatform.updateTrayPomodoro({ running: !!st.running, label: label, course: st.course });
      }
      const clock = document.getElementById("pomoClock");
      const modeLbl = document.getElementById("pomoModeLabel");
      const startBtn = document.getElementById("pomoStartBtn");
      const sel = document.getElementById("pomoCourseSel");
      if (clock) clock.textContent = label;
      if (modeLbl) modeLbl.textContent = st.mode === "focus" ? "Focus Session (25m)" : "Break Session (5m)";
      if (startBtn) startBtn.textContent = st.running ? "Pause" : "Start";
      if (sel && sel.value !== st.course) sel.value = st.course;
    }

    if (pomoTick) clearInterval(pomoTick);
    pomoTick = setInterval(renderPomo, 1000);
    renderPomo();

    pomoBtn.addEventListener("click", function () {
      popover.classList.remove("open");
      const open = pomoPopover.classList.toggle("open");
      pomoBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.getElementById("closePomoBtn").addEventListener("click", function () {
      pomoPopover.classList.remove("open");
      pomoBtn.setAttribute("aria-expanded", "false");
    });
    document.getElementById("pomoCourseSel").addEventListener("change", function (e) {
      const st = getPomoState();
      st.course = e.target.value;
      savePomoState(st);
    });
    document.getElementById("pomoStartBtn").addEventListener("click", function () {
      const st = getPomoState();
      if (st.running) {
        st.remainingSec = Math.max(1, Math.ceil((st.endTs - Date.now()) / 1000));
        st.running = false;
        st.endTs = 0;
      } else {
        st.running = true;
        st.endTs = Date.now() + st.remainingSec * 1000;
      }
      savePomoState(st);
      renderPomo();
    });
    document.getElementById("pomoResetBtn").addEventListener("click", function () {
      const st = getPomoState();
      st.running = false;
      st.endTs = 0;
      st.remainingSec = st.mode === "focus" ? 1500 : 300;
      savePomoState(st);
      renderPomo();
    });
    document.getElementById("pomoModeBtn").addEventListener("click", function () {
      const st = getPomoState();
      st.running = false;
      st.endTs = 0;
      st.mode = st.mode === "focus" ? "break" : "focus";
      st.remainingSec = st.mode === "focus" ? 1500 : 300;
      savePomoState(st);
      renderPomo();
    });

    dispBtn.addEventListener("click", function () {
      pomoPopover.classList.remove("open");
      const open = popover.classList.toggle("open");
      dispBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.getElementById("closeDispBtn").addEventListener("click", function () {
      popover.classList.remove("open");
      dispBtn.setAttribute("aria-expanded", "false");
    });
    popover.querySelectorAll("[data-set-theme]").forEach(function (b) {
      b.addEventListener("click", function () { applyTheme(b.getAttribute("data-set-theme")); });
    });
    popover.querySelectorAll("[data-font]").forEach(function (b) {
      b.addEventListener("click", function () {
        const p = getPrefs();
        p.fontScale = b.getAttribute("data-font");
        applyPrefs(p);
      });
    });
    document.getElementById("prefFocusMode").addEventListener("change", function (e) {
      toggleFocusMode(e.target.checked);
    });
    document.getElementById("prefDyslexia").addEventListener("change", function (e) {
      const p = getPrefs();
      p.dyslexia = e.target.checked;
      applyPrefs(p);
    });
    document.getElementById("prefMotion").addEventListener("change", function (e) {
      const p = getPrefs();
      p.reduceMotion = e.target.checked;
      applyPrefs(p);
    });
    document.getElementById("prefCompact").addEventListener("change", function (e) {
      const p = getPrefs();
      p.density = e.target.checked ? "compact" : "comfortable";
      applyPrefs(p);
    });
    function saveStudentProfile() {
      const p = getProgress();
      p.studentProfile = {
        roll: document.getElementById("profRollInput").value.trim(),
        name: document.getElementById("profNameInput").value.trim()
      };
      saveProgress(p);
    }
    document.getElementById("profRollInput").addEventListener("change", saveStudentProfile);
    document.getElementById("profNameInput").addEventListener("change", saveStudentProfile);
    document.getElementById("openShortcutsBtn").addEventListener("click", function () {
      popover.classList.remove("open");
      openShortcutsModal();
    });
    cmdBtn.addEventListener("click", openCmdPalette);
  }

  let cmdkEl = null;
  let lastFocused = null;
  let cmdkActiveIdx = 0;

  function openCmdPalette() {
    lastFocused = document.activeElement;
    if (!cmdkEl) {
      cmdkEl = document.createElement("div");
      cmdkEl.id = "cmdkModal";
      cmdkEl.className = "modal-backdrop no-print";
      cmdkEl.setAttribute("role", "dialog");
      cmdkEl.setAttribute("aria-modal", "true");
      cmdkEl.setAttribute("aria-label", "Global command search");
      cmdkEl.innerHTML =
        '<div class="modal-dialog">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<strong>Quick Command Search</strong>' +
            '<button type="button" id="cmdkClose" class="btn btn--sm btn--secondary">Esc</button>' +
          '</div>' +
          '<label class="sr-only" for="cmdkInput">Search courses, units, questions, MCQs, and PYQs</label>' +
          '<input id="cmdkInput" class="search-input" type="search" placeholder="Search courses, units, formulas, MCQs, PYQs..." autocomplete="off">' +
          '<div id="cmdkStatus" class="muted" style="font-size:0.8125rem">Type 2+ characters to search across 600+ study items</div>' +
          '<div id="cmdkResults" class="cmdk-list"></div>' +
        '</div>';
      document.body.appendChild(cmdkEl);
      document.getElementById("cmdkClose").addEventListener("click", closeModals);
      cmdkEl.addEventListener("click", function (e) { if (e.target === cmdkEl) closeModals(); });
      const inp = document.getElementById("cmdkInput");
      let timer = null;
      inp.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { renderCmdkResults(inp.value); }, 100);
      });
      inp.addEventListener("keydown", function (e) {
        const items = cmdkEl.querySelectorAll(".cmdk-item");
        if (e.key === "ArrowDown" && items.length) {
          e.preventDefault();
          cmdkActiveIdx = (cmdkActiveIdx + 1) % items.length;
          updateCmdkActive(items);
        } else if (e.key === "ArrowUp" && items.length) {
          e.preventDefault();
          cmdkActiveIdx = (cmdkActiveIdx - 1 + items.length) % items.length;
          updateCmdkActive(items);
        } else if (e.key === "Enter" && items[cmdkActiveIdx]) {
          e.preventDefault();
          items[cmdkActiveIdx].click();
        }
      });
    }
    cmdkEl.classList.add("open");
    const inp = document.getElementById("cmdkInput");
    inp.value = "";
    renderCmdkResults("");
    setTimeout(function () { inp.focus(); }, 20);
  }

  function updateCmdkActive(items) {
    items.forEach(function (el, i) {
      el.classList.toggle("is-active", i === cmdkActiveIdx);
    });
    if (items[cmdkActiveIdx]) items[cmdkActiveIdx].scrollIntoView({ block: "nearest" });
  }

  const FEATURE_COMMANDS = [
    { k: "Tool", c: "Home", t: "Browse R26 Semester-1 Courses", x: "courses directory syllabus 10 courses", h: "index.html#courses" },
    { k: "Tool", c: "UI", t: "Global Command Palette & Display Settings", x: "command palette shortcuts dark light contrast theme", h: "pages/about.html" },
    { k: "Tool", c: "Streak", t: "Study Streaks & Exam Countdown", x: "study streaks exam countdown daily goal", h: "index.html#homeWidgetsHost" },
    { k: "Tool", c: "Review", t: "Start today's review (20m Unified Queue)", x: "start todays review start today's review daily queue flashcards mistake vault bookmarks", h: "index.html#dailyReviewHost" },
    { k: "Tool", c: "Drill", t: "Drill weakest 3 units (<60% Auto-Drill)", x: "drill weakest 3 units auto drill quiz builder", h: "pages/26MTC01.html#mcq" },
    { k: "Tool", c: "Logbook", t: "Practical Lab Logbook & A4 Export", x: "open lab logbook practical observations export pdf csv", h: "pages/26CSC02.html#logbook" },
    { k: "Tool", c: "Analytics", t: "View weekly study report & charts", x: "view weekly study report this week analytics pomodoro minutes", h: "pages/progress.html#weeklyReportHost" },
    { k: "Tool", c: "Sync", t: "Resolve Sync Conflicts / Student Account", x: "resolve sync conflicts review sync changes cloud conflict account autosave", h: "pages/account.html" },
    { k: "Tool", c: "Cram", t: "Panic Mode Exam-Eve Sprint", x: "panic mode cram exam eve sprint weakest units", h: "pages/cram.html" },
    { k: "Tool", c: "Cards", t: "Leitner Spaced-Repetition Flashcards", x: "flashcards leitner spaced repetition recall", h: "pages/26MTC01.html#units" },
    { k: "Tool", c: "Cards", t: "26EGC01 3D Interactive Flashcards (45 Cards)", x: "26egc01 communicative english 3d flashcards units iii iv v", h: "pages/26EGC01.html#flashcards" },
    { k: "Tool", c: "Formula", t: "Formula Sheet Drawer", x: "formula sheet drawer equations copy 26mtc01 26pyc01 26ecc40", h: "pages/26MTC01.html#units" },
    { k: "Tool", c: "Sims", t: "Interactive STEM Simulators & Explorers", x: "simulators numerical methods stepper c memory visualizer quantum simulator electronics circuit explorer", h: "pages/26MTC01.html#units" },
    { k: "Tool", c: "Quiz", t: "Custom Multi-Unit Quiz Builder & Strict Exam Mode", x: "custom quiz builder strict exam mode timer palette", h: "pages/26CSC01.html#mcq" },
    { k: "Tool", c: "Vault", t: "Smart Mistake Vault & R26 Calculators", x: "mistake vault retest sgpa attendance grade calculator", h: "pages/progress.html" },
    { k: "Tool", c: "Daily 5", t: "Daily 5 Cross-Subject Micro-Challenge", x: "daily 5 cross subject challenge streak", h: "index.html#daily5Host" },
    { k: "Tool", c: "Library", t: "Study Materials & PDF Reader", x: "study materials pdf ppt reader library", h: "pages/materials.html" },
    { k: "Tool", c: "Apps", t: "Download PC & Mobile Offline Apps", x: "download apps windows macos linux android ios apk dmg", h: "pages/downloads.html" },
    { k: "Tool", c: "QG", t: "Quick Glance Revision Sheets", x: "quick glance revision sheets audio", h: "pages/quick-glance.html" },
    { k: "Tool", c: "PYQ", t: "Previous Year Papers & Split Viewer", x: "previous year papers pyq split viewer sample paper", h: "pages/pyq.html" },
    { k: "Tool", c: "Rev", t: "Timed Revision Test", x: "revision test timed 26pyc01", h: "pages/26PYC01.html#revision" },
    { k: "Tool", c: "About", t: "Feature Status & Syllabus Audit", x: "feature status about syllabus audit diagnostics", h: "pages/about.html#featureStatusHost" },
    { k: "Tool", c: "Studio", t: "Content Authoring Studio", x: "content authoring studio json csv mcq converter", h: "pages/studio.html" }
  ];

  function renderCmdkResults(query) {
    const listEl = document.getElementById("cmdkResults");
    const statusEl = document.getElementById("cmdkStatus");
    if (!listEl || !statusEl) return;
    const root = getRootPrefix();
    const q = query.trim();
    if (q.length < 2) {
      const quick = FEATURE_COMMANDS.slice(0, 10);
      statusEl.textContent = "Quick Jumps & Feature Shortcuts (type 2+ chars to search all items)";
      cmdkActiveIdx = 0;
      listEl.innerHTML = quick.map(function (it, idx) {
        return '<a class="cmdk-item' + (idx === 0 ? " is-active" : "") + '" href="' + root + it.h + '"><span><strong>' + escapeHtml(it.c) + '</strong> · ' + escapeHtml(it.t) + '</span><span class="badge badge--neutral">' + escapeHtml(it.k) + '</span></a>';
      }).join("");
      return;
    }

    ensureSearchIndex().then(function (index) {
      const scored = [];
      const fullList = FEATURE_COMMANDS.concat(index || []);
      for (let i = 0; i < fullList.length; i++) {
        const sc = fuzzyScore(fullList[i].x, q);
        if (sc > 0) scored.push({ item: fullList[i], score: sc });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      const top = scored.slice(0, 15);
      statusEl.textContent = top.length + " top matches" + (scored.length > 15 ? " (of " + scored.length + ")" : "");
      cmdkActiveIdx = 0;
      if (!top.length) {
        listEl.innerHTML = '<div class="cmdk-item"><span class="muted">No results for "' + escapeHtml(q) + '".</span></div>';
        return;
      }
      listEl.innerHTML = top.map(function (row, idx) {
        const it = row.item;
        const title = it.t.length > 85 ? it.t.slice(0, 85) + "..." : it.t;
        return '<a class="cmdk-item' + (idx === 0 ? " is-active" : "") + '" href="' + root + escapeHtml(it.h) + '">' +
          '<span><strong>' + escapeHtml(it.c) + '</strong> · ' + highlightMatch(title, q) + '</span>' +
          '<span class="badge badge--neutral">' + escapeHtml(it.k) + '</span>' +
        '</a>';
      }).join("");
    });
  }

  let shortcutsEl = null;
  function openShortcutsModal() {
    lastFocused = document.activeElement;
    if (!shortcutsEl) {
      shortcutsEl = document.createElement("div");
      shortcutsEl.id = "shortcutsModal";
      shortcutsEl.className = "modal-backdrop no-print";
      shortcutsEl.setAttribute("role", "dialog");
      shortcutsEl.setAttribute("aria-modal", "true");
      shortcutsEl.setAttribute("aria-label", "Keyboard shortcuts");
      shortcutsEl.innerHTML =
        '<div class="modal-dialog">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<strong>Keyboard Shortcuts</strong>' +
            '<button type="button" id="scCloseBtn" class="btn btn--sm btn--secondary">Close (Esc)</button>' +
          '</div>' +
          '<div class="table-wrap"><table><caption>Portal Navigation & Quiz Shortcuts</caption><thead><tr><th scope="col">Key</th><th scope="col">Action</th></tr></thead><tbody>' +
            '<tr><td class="mono">Ctrl+K / Cmd+K</td><td>Open Global Command Palette</td></tr>' +
            '<tr><td class="mono">?</td><td>Open this Keyboard Shortcuts modal</td></tr>' +
            '<tr><td class="mono">t</td><td>Cycle theme (Light / Dark / High-Contrast)</td></tr>' +
            '<tr><td class="mono">ArrowLeft / ArrowRight</td><td>Switch subject tabs when focused</td></tr>' +
            '<tr><td class="mono">1 – 4</td><td>Select MCQ option in active quiz question</td></tr>' +
            '<tr><td class="mono">j / k</td><td>Next / Previous quiz question</td></tr>' +
            '<tr><td class="mono">Ctrl+Enter</td><td>Submit active MCQ quiz</td></tr>' +
            '<tr><td class="mono">Space</td><td>Flip active flashcard</td></tr>' +
          '</tbody></table></div>' +
        '</div>';
      document.body.appendChild(shortcutsEl);
      document.getElementById("scCloseBtn").addEventListener("click", closeModals);
      shortcutsEl.addEventListener("click", function (e) { if (e.target === shortcutsEl) closeModals(); });
    }
    shortcutsEl.classList.add("open");
    setTimeout(function () { document.getElementById("scCloseBtn").focus(); }, 20);
  }

  function closeModals() {
    if (cmdkEl) cmdkEl.classList.remove("open");
    if (shortcutsEl) shortcutsEl.classList.remove("open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function initGlobalKeys() {
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdPalette();
        return;
      }
      if (e.key === "Escape") {
        const disp = document.getElementById("displayPopover");
        const pomo = document.getElementById("pomoPopover");
        if (disp) disp.classList.remove("open");
        if (pomo) pomo.classList.remove("open");
        if ((cmdkEl && cmdkEl.classList.contains("open")) || (shortcutsEl && shortcutsEl.classList.contains("open"))) {
          closeModals();
        }
        return;
      }
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "?") {
        e.preventDefault();
        openShortcutsModal();
      } else if (e.key === "t") {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        const next = cur === "light" ? "dark" : (cur === "dark" ? "high-contrast" : "light");
        applyTheme(next);
        toast("Theme: " + next);
      }
    });
  }

  function initFooterTools() {
    const bottom = document.querySelector(".footer-bottom");
    if (bottom && !document.getElementById("offlineStatusPill")) {
      const pill = document.createElement("span");
      pill.id = "offlineStatusPill";
      pill.className = "badge badge--neutral";
      function updateOnline() {
        if (location.protocol === "file:") {
          pill.textContent = "Local File Mode";
          pill.className = "badge badge--ok";
        } else if (!navigator.onLine) {
          pill.textContent = "Offline Mode";
          pill.className = "badge badge--warn";
        } else {
          pill.textContent = "Offline Ready";
          pill.className = "badge badge--ok";
        }
      }
      updateOnline();
      window.addEventListener("online", updateOnline);
      window.addEventListener("offline", updateOnline);
      bottom.appendChild(pill);
    }

    const btt = document.createElement("button");
    btt.type = "button";
    btt.className = "back-to-top no-print";
    btt.setAttribute("aria-label", "Back to top");
    btt.textContent = "Top";
    document.body.appendChild(btt);
    window.addEventListener("scroll", function () {
      const show = window.scrollY > window.innerHeight * 1.3;
      btt.classList.toggle("visible", show);
    }, { passive: true });
    btt.addEventListener("click", function () {
      const reduce = document.documentElement.getAttribute("data-reduce-motion") === "true";
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }

  function initStorageSyncAndBackupCheck() {
    window.addEventListener("storage", function (e) {
      if (e.key === THEME_KEY && e.newValue) applyTheme(e.newValue);
      if (e.key === PREFS_KEY && e.newValue) {
        try { applyPrefs(JSON.parse(e.newValue)); } catch (err) { reportError("storage:sync-prefs", err); }
      }
      if (e.key === STORAGE_KEY) {
        window.dispatchEvent(new CustomEvent("cs:storage-sync"));
      }
    });
    const p = getProgress();
    const hasData = Object.keys(p.completedUnits).length > 0 || p.quizAttempts.length > 0;
    if (hasData && p.lastBackupAt) {
      const ageDays = (Date.now() - Date.parse(p.lastBackupAt)) / 86400000;
      if (ageDays > 14) {
        showStorageWarning("It has been over 14 days since your last progress backup. Export a JSON copy to keep your study history safe.");
      }
    }
  }

  function registerServiceWorker() {
    if ((location.protocol === "http:" || location.protocol === "https:") && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(getRootPrefix() + "sw.js").catch(function (err) {
        reportError("sw:register", err);
      });
    }
  }

  function initMobileBottomNav() {
    if (document.getElementById("mobileBottomNav")) return;
    const root = getRootPrefix();
    const page = document.body.getAttribute("data-page") || "";
    const items = [
      {
        key: "home",
        label: "Home",
        href: root + "index.html",
        svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" stroke-linejoin="round"/></svg>'
      },
      {
        key: "materials",
        label: "Materials",
        href: root + "pages/materials.html",
        svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/></svg>'
      },
      {
        key: "quick-glance",
        label: "Glance",
        href: root + "pages/quick-glance.html",
        svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8Z" stroke-linejoin="round"/></svg>'
      },
      {
        key: "progress",
        label: "Progress",
        href: root + "pages/progress.html",
        svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 19h16M7 15v-4M12 15V7M17 15V9" stroke-linecap="round"/></svg>'
      },
      {
        key: "account",
        label: "Account",
        href: root + "pages/account.html",
        svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0" stroke-linecap="round"/></svg>'
      }
    ];
    const nav = document.createElement("nav");
    nav.id = "mobileBottomNav";
    nav.className = "mobile-bottom-nav no-print";
    nav.setAttribute("aria-label", "Mobile quick navigation");
    nav.innerHTML = items.map(function (it) {
      const active = page === it.key ? ' aria-current="page"' : "";
      return '<a href="' + it.href + '"' + active + '>' + it.svg + '<span>' + it.label + '</span></a>';
    }).join("");
    document.body.appendChild(nav);
  }

  function initReadingProgressAndFocusPill() {
    const page = document.body.getAttribute("data-page") || "";
    if (page === "subject" || page === "quick-glance") {
      if (!document.getElementById("csReadProgressBar")) {
        const bar = document.createElement("div");
        bar.id = "csReadProgressBar";
        bar.className = "read-progress-bar no-print";
        bar.setAttribute("aria-hidden", "true");
        document.body.appendChild(bar);
        window.addEventListener("scroll", function () {
          const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          const pct = Math.max(0, Math.min(100, (window.scrollY / max) * 100));
          bar.style.width = pct.toFixed(1) + "%";
        }, { passive: true });
      }
    }
    if (!document.getElementById("exitFocusPill")) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.id = "exitFocusPill";
      pill.className = "btn btn--sm btn--primary exit-focus-pill no-print";
      pill.textContent = "Exit Focus";
      pill.addEventListener("click", function () { toggleFocusMode(false); });
      document.body.appendChild(pill);
    }
  }

  function initNav() {
    const brandSpan = document.querySelector(".site-header .brand > span");
    if (brandSpan && !brandSpan.querySelector(".brand-short")) {
      const fullTxt = brandSpan.textContent;
      brandSpan.innerHTML = '<span class="brand-long">' + escapeHtml(fullTxt) + '</span><span class="brand-short" aria-hidden="true">C. Saraswati</span>';
    }
    const toggle = document.getElementById("themeToggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        const next = cur === "light" ? "dark" : (cur === "dark" ? "high-contrast" : "light");
        applyTheme(next);
      });
    }
    const menuBtn = document.getElementById("navToggle");
    const drawer = document.getElementById("mobileDrawer");
    if (menuBtn && drawer) {
      if (!document.getElementById("drawerToolsSection")) {
        const sec = document.createElement("div");
        sec.id = "drawerToolsSection";
        sec.className = "mobile-drawer-section";
        sec.innerHTML =
          '<div class="muted" style="font-size:0.8125rem;font-weight:600">Mobile Tools &amp; Display</div>' +
          '<div class="row-wrap">' +
            '<button type="button" id="drawerPomoBtn" class="btn btn--sm btn--secondary">Pomodoro Timer</button>' +
            '<button type="button" id="drawerSearchBtn" class="btn btn--sm btn--secondary">Search (Ctrl+K)</button>' +
            '<button type="button" id="drawerThemeBtn" class="btn btn--sm btn--secondary">Cycle Theme</button>' +
            '<button type="button" id="drawerFocusBtn" class="btn btn--sm btn--secondary">Focus Mode</button>' +
            '<button type="button" id="drawerShortcutsBtn" class="btn btn--sm btn--secondary">Shortcuts</button>' +
          '</div>' +
          '<div data-install-slot="drawer" hidden></div>';
        drawer.appendChild(sec);
      }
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
      const closeDrawer = function () {
        drawer.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.textContent = "Menu";
      };
      const dp = document.getElementById("drawerPomoBtn");
      if (dp) dp.addEventListener("click", function () {
        closeDrawer();
        const pp = document.getElementById("pomoPopover");
        if (pp) pp.classList.toggle("open");
      });
      const ds = document.getElementById("drawerSearchBtn");
      if (ds) ds.addEventListener("click", function () {
        closeDrawer();
        openCmdPalette();
      });
      const dt = document.getElementById("drawerThemeBtn");
      if (dt) dt.addEventListener("click", function () {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        const next = cur === "light" ? "dark" : (cur === "dark" ? "high-contrast" : "light");
        applyTheme(next);
        toast("Theme: " + next);
      });
      const df = document.getElementById("drawerFocusBtn");
      if (df) df.addEventListener("click", function () {
        closeDrawer();
        toggleFocusMode();
      });
      const dsc = document.getElementById("drawerShortcutsBtn");
      if (dsc) dsc.addEventListener("click", function () {
        closeDrawer();
        openShortcutsModal();
      });
    }
    const btn404 = document.getElementById("open404SearchBtn");
    if (btn404) btn404.addEventListener("click", openCmdPalette);
    initHeaderTools();
    initGlobalKeys();
    initFooterTools();
    initMobileBottomNav();
    initReadingProgressAndFocusPill();
    renderInstallContainers();
    initStorageSyncAndBackupCheck();
    if (window.CSPlatform && window.CSPlatform.storage && window.CSPlatform.isNative()) {
      window.CSPlatform.storage.getItem(STORAGE_KEY).then(function (nativeRaw) {
        if (!nativeRaw) return;
        const curRaw = localStorage.getItem(STORAGE_KEY);
        if (!curRaw || curRaw.length < nativeRaw.length) {
          localStorage.setItem(STORAGE_KEY, nativeRaw);
          window.dispatchEvent(new CustomEvent("cs:storage-sync"));
        }
      });
    }
    if (window.CSPlatform && window.CSPlatform.registerBackButton) {
      window.CSPlatform.registerBackButton(function () {
        const reader = document.getElementById("csMobileReaderModal");
        if (reader && reader.classList.contains("open") && window.CS_READER) {
          window.CS_READER.close();
          return true;
        }
        const drw = document.getElementById("mobileDrawer");
        if (drw && drw.classList.contains("open")) {
          drw.classList.remove("open");
          return true;
        }
        if ((cmdkEl && cmdkEl.classList.contains("open")) || (shortcutsEl && shortcutsEl.classList.contains("open"))) {
          closeModals();
          return true;
        }
        return false;
      });
    }
    if (window.CSFeatures) {
      window.CSFeatures.register({
        id: "cmd-palette",
        title: "Global Command Palette (Ctrl+K)",
        pages: ["all"],
        platforms: ["all"],
        priority: 10,
        mount: function () { return !!document.getElementById("cmdkTrigger"); }
      });
      window.CSFeatures.register({
        id: "pomodoro",
        title: "Header Pomodoro Study Timer",
        pages: ["all"],
        platforms: ["all"],
        priority: 15,
        mount: function () { return !!document.getElementById("pomoTrigger"); }
      });
      if (typeof window.CSFeatures.mountAll === "function") {
        window.CSFeatures.mountAll({ page: document.body.getAttribute("data-page") || "" });
      }
    }
    registerServiceWorker();
  }

  window.CS = {
    escapeHtml: escapeHtml,
    formatMath: formatMath,
    getRootPrefix: getRootPrefix,
    getProgress: getProgress,
    saveProgress: saveProgress,
    toggleUnitComplete: toggleUnitComplete,
    isUnitComplete: isUnitComplete,
    toggleExperimentComplete: toggleExperimentComplete,
    isExperimentComplete: isExperimentComplete,
    toggleMaterialRead: toggleMaterialRead,
    isMaterialRead: isMaterialRead,
    recordQuizAttempt: recordQuizAttempt,
    recordRevisionAttempt: recordRevisionAttempt,
    recordMistake: recordMistake,
    tagMistake: tagMistake,
    reviewMistake: reviewMistake,
    toggleBookmark: toggleBookmark,
    isBookmarked: isBookmarked,
    getCourseCompletion: getCourseCompletion,
    getCourseReadiness: getCourseReadiness,
    encodeSyncCode: encodeSyncCode,
    decodeSyncCode: decodeSyncCode,
    formatDuration: formatDuration,
    fuzzyScore: fuzzyScore,
    highlightMatch: highlightMatch,
    whenReady: whenReady,
    ensureUnitLoaded: ensureUnitLoaded,
    ensureMcqLoaded: ensureMcqLoaded,
    ensureSearchIndex: ensureSearchIndex,
    toast: toast,
    announce: announce,
    reportError: reportError,
    showStorageWarning: showStorageWarning,
    copyText: copyText,
    applyTheme: applyTheme,
    getPrefs: getPrefs,
    applyPrefs: applyPrefs,
    toggleFocusMode: toggleFocusMode,
    renderInstallContainers: renderInstallContainers,
    openCmdPalette: openCmdPalette,
    openShortcutsModal: openShortcutsModal,
    STORAGE_KEY: STORAGE_KEY
  };

  initTheme();
  applyPrefs(getPrefs());
  document.addEventListener("DOMContentLoaded", initNav);
})();
