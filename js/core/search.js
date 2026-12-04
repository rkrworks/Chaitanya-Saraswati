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
    x: "drill weakest 3 units auto drill quiz builder",
    h: "pages/26MTC01.html#mcq"
  },
  {
    k: "Tool",
    c: "Logbook",
    t: "Practical Lab Logbook & A4 Export",
    x: "open lab logbook practical observations export pdf csv",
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
    x: "panic mode cram exam eve sprint weakest units",
    h: "pages/cram.html"
  },
  {
    k: "Tool",
    c: "Cards",
    t: "Leitner Spaced-Repetition Flashcards",
    x: "flashcards leitner spaced repetition recall",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Cards",
    t: "26EGC01 3D Interactive Flashcards (45 Cards)",
    x: "26egc01 communicative english 3d flashcards units iii iv v",
    h: "pages/26EGC01.html#flashcards"
  },
  {
    k: "Tool",
    c: "Formula",
    t: "Formula Sheet Drawer",
    x: "formula sheet drawer equations copy 26mtc01 26pyc01 26ecc40",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Sims",
    t: "Interactive STEM Simulators & Explorers",
    x: "simulators numerical methods stepper c memory visualizer quantum simulator electronics circuit explorer",
    h: "pages/26MTC01.html#units"
  },
  {
    k: "Tool",
    c: "Quiz",
    t: "Custom Multi-Unit Quiz Builder & Strict Exam Mode",
    x: "custom quiz builder strict exam mode timer palette",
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
    x: "study materials pdf ppt reader library",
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
    x: "quick glance revision sheets audio",
    h: "pages/quick-glance.html"
  },
  {
    k: "Tool",
    c: "PYQ",
    t: "Previous Year Papers & Split Viewer",
    x: "previous year papers pyq split viewer sample paper",
    h: "pages/pyq.html"
  },
  { k: "Tool", c: "Rev", t: "Timed Revision Test", x: "revision test timed 26pyc01", h: "pages/26PYC01.html#revision" },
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
