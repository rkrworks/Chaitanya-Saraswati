/** @type {Record<string, string>} */
export const FALLBACK_SHORT = {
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

/** @type {string[]} */
export const CANON_UNITS = [
  "Unit I",
  "Unit I & II",
  "Units I–II",
  "Unit II",
  "Unit III",
  "Unit IV",
  "Unit V",
  "Module 1",
  "Module 1 (Curves & Points)",
  "Module 1 (Projections)",
  "Module 2",
  "Module 2 (Isometric)",
  "Module 2 (Solids & Sections)",
  "Lab",
  "All Units",
  "Syllabus & Guides",
  "Timetables & Notices",
  "Student Resources"
];

/**
 * Resolves a material path to local relative URL (dev or offline) or Vercel Blob URL (production).
 * @param {string | null | undefined} relPath
 * @param {string | null | undefined} [remoteUrl]
 * @returns {string}
 */
export function resolveMaterialHref(relPath, remoteUrl) {
  const path = String(relPath || "");
  if (!path) return "";
  if (remoteUrl && path.indexOf("materials/") === 0) {
    const isLocal =
      typeof location !== "undefined" &&
      (location.protocol === "file:" || location.hostname === "localhost" || location.hostname === "127.0.0.1");
    if (!isLocal) return remoteUrl;
  }
  return "../" + path;
}

/**
 * Returns the canonical short label for a course object or code.
 * @param {string | Record<string, any> | null | undefined} courseOrCode
 * @param {Array<Record<string, any>>} [allCourses]
 * @returns {string}
 */
export function getCourseShort(courseOrCode, allCourses) {
  if (courseOrCode && typeof courseOrCode === "object") {
    return courseOrCode.short || FALLBACK_SHORT[courseOrCode.code] || courseOrCode.code || "";
  }
  const code = String(courseOrCode || "");
  if (!code || code === "GENERAL") return "";
  if (Array.isArray(allCourses)) {
    const found = allCourses.find(function (c) {
      return c && c.code === code;
    });
    if (found && found.short) return found.short;
  }
  return FALLBACK_SHORT[code] || code;
}

/**
 * Returns syllabus order index for a course code (`GENERAL` / unknown at end).
 * @param {string} code
 * @param {Array<Record<string, any>>} [allCourses]
 * @returns {number}
 */
export function getCourseOrderIndex(code, allCourses) {
  if (!code || code === "GENERAL") return 999;
  if (Array.isArray(allCourses)) {
    const idx = allCourses.findIndex(function (c) {
      return c && c.code === code;
    });
    if (idx !== -1) return idx;
  }
  const fallbackKeys = Object.keys(FALLBACK_SHORT);
  const fIdx = fallbackKeys.indexOf(code);
  return fIdx !== -1 ? fIdx : 500;
}

/**
 * Parses an integer unit/module number from a unit label string.
 * @param {string | number | null | undefined} unitLabel
 * @returns {number | null}
 */
export function parseUnitNumber(unitLabel) {
  if (typeof unitLabel === "number" && Number.isFinite(unitLabel) && unitLabel > 0) {
    return Math.floor(unitLabel);
  }
  const s = String(unitLabel || "").trim();
  if (!s) return null;
  if (/^(Lab|All Units|Syllabus|Timetables|Student Resources)/i.test(s)) return null;
  const modMatch = s.match(/\bModule\s+(\d+)/i);
  if (modMatch) return Number(modMatch[1]);
  const numMatch = s.match(/\bUnits?\s+(\d+)/i);
  if (numMatch) return Number(numMatch[1]);
  const romMatch = s.match(/\bUnits?\s+(IV|III|II|I|V)\b/i);
  if (romMatch) {
    /** @type {Record<string, number>} */
    const rom = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
    return rom[romMatch[1].toUpperCase()] || null;
  }
  return null;
}

/**
 * Computes a numeric sort rank for canonical unit/module ordering.
 * @param {string} label
 * @returns {number}
 */
function getUnitSortRank(label) {
  const s = String(label || "").trim();
  const exact = CANON_UNITS.indexOf(s);
  if (exact !== -1) return exact;
  const uNum = parseUnitNumber(s);
  if (/^Units?\s/i.test(s) && uNum !== null) {
    return uNum <= 5 ? uNum + 0.5 : 10 + uNum;
  }
  if (/^Module\s/i.test(s) && uNum !== null) {
    return 100 + uNum * 10;
  }
  return 500;
}

/**
 * Strictly compares two unit/module labels in canonical syllabus order.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareUnits(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  const ra = getUnitSortRank(sa);
  const rb = getUnitSortRank(sb);
  if (ra !== rb) return ra - rb;
  return sa.localeCompare(sb);
}

/**
 * Respects OS/app reduced-motion preference for programmatic scroll behavior.
 * @returns {"auto" | "smooth"}
 */
export function getScrollBehavior() {
  if (typeof document !== "undefined" && document.documentElement.getAttribute("data-reduce-motion") === "true") {
    return "auto";
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return "auto";
  }
  return "smooth";
}

/**
 * Prepends the subject short form to searchable text so queries like "oqt" or "bes" rank first.
 * @param {Record<string, any>} item
 * @returns {string}
 */
export function enrichSearchText(item) {
  const short = getCourseShort(item && item.c);
  const base = String((item && item.x) || "");
  return short ? short.toLowerCase() + " " + base : base;
}

/**
 * Splits a search query into normalized tokens (length >= 2).
 * @param {string} query
 * @returns {string[]}
 */
export function tokenizeQuery(query) {
  return String(query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(function (t) {
      return t.length >= 2;
    });
}

/**
 * Computes whether edit distance between two words is <= 1.
 * @param {string} a
 * @param {string} b
 * @returns {number} 0 if equal, 1 if single edit away, 2 otherwise
 */
export function editDistLe1(a, b) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return 2;
  let i = 0;
  let j = 0;
  let diffs = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      diffs++;
      if (diffs > 1) return 2;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < la || j < lb) diffs++;
  return diffs;
}

/**
 * Scores a searchable text string against a query with 1-edit typo tolerance.
 * @param {string} text
 * @param {string} query
 * @returns {number}
 */
export function fuzzyScore(text, query) {
  const hay = String(text || "").toLowerCase();
  const q = String(query || "")
    .trim()
    .toLowerCase();
  if (!q) return 0;
  if (hay.indexOf(q) !== -1) return 100 - Math.min(40, hay.indexOf(q));
  const tokens = tokenizeQuery(q);
  if (!tokens.length) return 0;
  const words = hay.split(/[^a-z0-9]+/);
  let score = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (hay.indexOf(tok) !== -1) {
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

/** @type {Array<{k: string, c: string, t: string, x: string, h: string}>} */
export const FEATURE_COMMANDS = [
  {
    k: "Tool",
    c: "Home",
    t: "Browse R26 Semester-1 Courses",
    x: "courses directory syllabus 10 courses",
    h: "index.html#courses"
  },
  {
    k: "Tool",
    c: "UI",
    t: "Global Command Palette & Display Settings",
    x: "command palette shortcuts dark light contrast theme",
    h: "pages/about.html"
  },
  {
    k: "Tool",
    c: "Streak",
    t: "Study Streaks & Exam Countdown",
    x: "study streaks exam countdown daily goal",
    h: "index.html#homeWidgetsHost"
  },
  {
    k: "Tool",
    c: "Review",
    t: "Start today's review (20m Unified Queue)",
    x: "start todays review start today's review daily queue flashcards mistake vault bookmarks",
    h: "index.html#dailyReviewHost"
  },
  {
    k: "Tool",
    c: "Drill",
    t: "Drill weakest 3 units (<60% Auto-Drill)",
    x: "drill weakest 3 units auto drill quiz builder cnm 26mtc01",
    h: "pages/26MTC01.html#mcq"
  },
  {
    k: "Tool",
    c: "Logbook",
    t: "Practical Lab Logbook & A4 Export",
    x: "open lab logbook practical observations export pdf csv pspc lab 26csc02",
    h: "pages/26CSC02.html#logbook"
  },
  {
    k: "Tool",
    c: "Analytics",
    t: "View weekly study report & charts",
    x: "view weekly study report this week analytics pomodoro minutes",
    h: "pages/progress.html#weeklyReportHost"
  },
  {
    k: "Tool",
    c: "Sync",
    t: "Resolve Sync Conflicts / Student Account",
    x: "resolve sync conflicts review sync changes cloud conflict account autosave",
    h: "pages/account.html"
  },
  {
    k: "Tool",
    c: "Cram",
    t: "Panic Mode Exam-Eve Sprint",
    x: "panic mode cram exam eve sprint weakest units cnm oqt pspc ce bes",
    h: "pages/cram.html"
  },
  {
    k: "Tool",
    c: "Cards",
    t: "Leitner Spaced-Repetition Flashcards",
    x: "flashcards leitner spaced repetition recall cnm 26mtc01",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Cards",
    t: "CE · 26EGC01 3D Interactive Flashcards (45 Cards)",
    x: "ce 26egc01 communicative english 3d flashcards units iii iv v",
    h: "pages/26EGC01.html#flashcards"
  },
  {
    k: "Tool",
    c: "Formula",
    t: "Formula Sheet Drawer",
    x: "formula sheet drawer equations copy cnm oqt bes 26mtc01 26pyc01 26ecc40",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Sims",
    t: "Interactive STEM Simulators & Explorers",
    x: "simulators numerical methods stepper c memory visualizer quantum simulator electronics circuit explorer cnm oqt pspc bes",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Quiz",
    t: "Custom Multi-Unit Quiz Builder & Strict Exam Mode",
    x: "custom quiz builder strict exam mode timer palette pspc 26csc01",
    h: "pages/26CSC01.html#mcq"
  },
  {
    k: "Tool",
    c: "Vault",
    t: "Smart Mistake Vault & R26 Calculators",
    x: "mistake vault retest sgpa attendance grade calculator",
    h: "pages/progress.html"
  },
  {
    k: "Tool",
    c: "Daily 5",
    t: "Daily 5 Cross-Subject Micro-Challenge",
    x: "daily 5 cross subject challenge streak",
    h: "index.html#daily5Host"
  },
  {
    k: "Tool",
    c: "Library",
    t: "Study Materials & PDF Reader",
    x: "study materials pdf ppt reader library study guides",
    h: "pages/materials.html"
  },
  {
    k: "Tool",
    c: "Apps",
    t: "Download PC & Mobile Offline Apps",
    x: "download apps windows macos linux android ios apk dmg",
    h: "pages/downloads.html"
  },
  {
    k: "Tool",
    c: "QG",
    t: "Quick Glance Revision Sheets",
    x: "quick glance revision sheets audio cnm oqt pspc ce bes caed",
    h: "pages/quick-glance.html"
  },
  {
    k: "Tool",
    c: "PYQ",
    t: "Previous Year Papers & Split Viewer",
    x: "previous year papers pyq split viewer sample paper",
    h: "pages/pyq.html"
  },
  {
    k: "Tool",
    c: "Rev",
    t: "Timed Revision Test (OQT · 26PYC01)",
    x: "revision test timed oqt 26pyc01",
    h: "pages/26PYC01.html#revision"
  },
  {
    k: "Tool",
    c: "About",
    t: "Feature Status & Syllabus Audit",
    x: "feature status about syllabus audit diagnostics",
    h: "pages/about.html#featureStatusHost"
  },
  {
    k: "Tool",
    c: "Studio",
    t: "Content Authoring Studio",
    x: "content authoring studio json csv mcq converter",
    h: "pages/studio.html"
  }
];
