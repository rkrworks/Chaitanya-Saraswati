export const ALLOWED_PROGRESS_KEYS = [
  "schemaVersion",
  "completedUnits",
  "completedExperiments",
  "readMaterials",
  "quizAttempts",
  "revisionAttempts",
  "selectedBranch",
  "notes",
  "bookmarks",
  "flashcards",
  "flaggedMcqs",
  "pyqStatus",
  "pomodoro",
  "streak",
  "recentHistory",
  "examDates",
  "studyPlan",
  "studentProfile",
  "mistakeVault",
  "daily5",
  "lastBackupAt"
];

export function stripUnsafeText(val, maxLen = 16000) {
  const s = String(val == null ? "" : val);
  let cleaned = "";
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    const keep = code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    if (keep) cleaned += s[i];
  }
  return cleaned
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<\/?script[^>]*>/gi, "")
    .slice(0, maxLen);
}

export function sanitizeProgressPayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "Progress payload must be an object" };
  }
  const keys = Object.keys(raw);
  for (const k of keys) {
    if (!ALLOWED_PROGRESS_KEYS.includes(k)) {
      return { error: "Disallowed payload key: " + k };
    }
  }
  const clean = {
    schemaVersion: 3,
    completedUnits:
      raw.completedUnits && typeof raw.completedUnits === "object" && !Array.isArray(raw.completedUnits)
        ? raw.completedUnits
        : {},
    completedExperiments:
      raw.completedExperiments &&
      typeof raw.completedExperiments === "object" &&
      !Array.isArray(raw.completedExperiments)
        ? raw.completedExperiments
        : {},
    readMaterials:
      raw.readMaterials && typeof raw.readMaterials === "object" && !Array.isArray(raw.readMaterials)
        ? raw.readMaterials
        : {},
    quizAttempts: Array.isArray(raw.quizAttempts) ? raw.quizAttempts.slice(0, 120) : [],
    revisionAttempts: Array.isArray(raw.revisionAttempts) ? raw.revisionAttempts.slice(0, 60) : [],
    selectedBranch: typeof raw.selectedBranch === "string" ? raw.selectedBranch.slice(0, 24) : "IT",
    notes: {},
    bookmarks: raw.bookmarks && typeof raw.bookmarks === "object" && !Array.isArray(raw.bookmarks) ? raw.bookmarks : {},
    flashcards:
      raw.flashcards && typeof raw.flashcards === "object" && !Array.isArray(raw.flashcards) ? raw.flashcards : {},
    flaggedMcqs:
      raw.flaggedMcqs && typeof raw.flaggedMcqs === "object" && !Array.isArray(raw.flaggedMcqs) ? raw.flaggedMcqs : {},
    pyqStatus: raw.pyqStatus && typeof raw.pyqStatus === "object" && !Array.isArray(raw.pyqStatus) ? raw.pyqStatus : {},
    pomodoro:
      raw.pomodoro && typeof raw.pomodoro === "object" ? raw.pomodoro : { totalMinutes: 0, byCourse: {}, sessions: [] },
    streak:
      raw.streak && typeof raw.streak === "object"
        ? raw.streak
        : { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
    recentHistory: Array.isArray(raw.recentHistory) ? raw.recentHistory.slice(0, 5) : [],
    examDates: raw.examDates && typeof raw.examDates === "object" && !Array.isArray(raw.examDates) ? raw.examDates : {},
    studyPlan: raw.studyPlan && typeof raw.studyPlan === "object" ? raw.studyPlan : { days: 7, created: "", items: [] },
    studentProfile: {
      name: stripUnsafeText(raw.studentProfile && raw.studentProfile.name ? raw.studentProfile.name : "", 80).trim(),
      roll: stripUnsafeText(raw.studentProfile && raw.studentProfile.roll ? raw.studentProfile.roll : "", 24).trim()
    },
    mistakeVault:
      raw.mistakeVault && typeof raw.mistakeVault === "object" && !Array.isArray(raw.mistakeVault)
        ? raw.mistakeVault
        : {},
    daily5: raw.daily5 && typeof raw.daily5 === "object" && !Array.isArray(raw.daily5) ? raw.daily5 : {},
    lastBackupAt: typeof raw.lastBackupAt === "string" ? raw.lastBackupAt.slice(0, 40) : ""
  };

  if (raw.notes && typeof raw.notes === "object" && !Array.isArray(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (typeof k === "string" && k.length <= 40) {
        clean.notes[k] = stripUnsafeText(v, 20000);
      }
    }
  }
  return { payload: clean };
}

function mergeTimestampMaps(a = {}, b = {}) {
  const out = Object.assign({}, a);
  for (const [k, v] of Object.entries(b || {})) {
    if (!out[k]) {
      out[k] = v;
      continue;
    }
    const ta = typeof out[k] === "string" ? out[k] : (out[k] && (out[k].ts || out[k].date)) || "";
    const tb = typeof v === "string" ? v : (v && (v.ts || v.date)) || "";
    if (String(tb) > String(ta)) out[k] = v;
  }
  return out;
}

function dedupAttempts(listA = [], listB = [], cap = 100) {
  const map = new Map();
  for (const it of listA.concat(listB)) {
    if (!it || typeof it !== "object") continue;
    const key = [it.date || "", it.course || "", it.score ?? "", it.total ?? ""].join("|");
    if (!map.has(key)) map.set(key, it);
  }
  return Array.from(map.values())
    .sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")))
    .slice(0, cap);
}

function computeStreaks(dailyLog) {
  const days = Object.keys(dailyLog || {})
    .filter((d) => (dailyLog[d] || 0) > 0)
    .sort();
  if (!days.length) return { current: 0, longest: 0, lastDate: "" };
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = Date.parse(days[i - 1] + "T00:00:00Z");
    const cur = Date.parse(days[i] + "T00:00:00Z");
    if (Math.round((cur - prev) / 86400000) === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  return { current: run, longest, lastDate: days[days.length - 1] };
}

export function mergeProgress(localRaw, remoteRaw) {
  const local = sanitizeProgressPayload(localRaw || {}).payload || sanitizeProgressPayload({}).payload;
  const remote = sanitizeProgressPayload(remoteRaw || {}).payload || sanitizeProgressPayload({}).payload;

  const mergedNotes = Object.assign({}, remote.notes);
  for (const [k, v] of Object.entries(local.notes)) {
    const lv = String(v || "").trim();
    const rv = String(mergedNotes[k] || "").trim();
    if (!lv) continue;
    if (!rv || lv === rv) {
      mergedNotes[k] = v;
    } else if (lv.includes(rv)) {
      mergedNotes[k] = lv;
    } else if (rv.includes(lv)) {
      mergedNotes[k] = rv;
    } else {
      const stamp = new Date().toISOString().slice(0, 10);
      mergedNotes[k] = lv + "\n\n--- Synced Note (" + stamp + ") ---\n" + rv;
    }
  }

  const mergedCards = Object.assign({}, remote.flashcards);
  for (const [k, v] of Object.entries(local.flashcards)) {
    const cur = mergedCards[k];
    if (!cur) {
      mergedCards[k] = v;
    } else {
      const lBox = Number(v.box || 1);
      const rBox = Number(cur.box || 1);
      const lDue = Number(v.due || v.nextReview || 0);
      const rDue = Number(cur.due || cur.nextReview || 0);
      mergedCards[k] = {
        box: Math.max(lBox, rBox),
        due: Math.max(lDue, rDue)
      };
    }
  }

  const pomoMap = new Map();
  const allSessions = (local.pomodoro.sessions || []).concat(remote.pomodoro.sessions || []);
  for (const s of allSessions) {
    if (!s || typeof s !== "object") continue;
    const key = [s.date || "", s.course || "", s.minutes || 0].join("|");
    if (!pomoMap.has(key)) pomoMap.set(key, s);
  }
  const sessions = Array.from(pomoMap.values())
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 50);
  const byCourse = {};
  let totalMinutes = 0;
  for (const s of sessions) {
    const mins = Number(s.minutes || 0);
    if (mins > 0 && s.course) {
      byCourse[s.course] = (byCourse[s.course] || 0) + mins;
      totalMinutes += mins;
    }
  }

  const dailyLog = Object.assign({}, remote.streak.dailyLog || {});
  for (const [day, cnt] of Object.entries(local.streak.dailyLog || {})) {
    dailyLog[day] = Math.max(Number(dailyLog[day] || 0), Number(cnt || 0));
  }
  const sc = computeStreaks(dailyLog);

  const histMap = new Map();
  for (const h of (local.recentHistory || []).concat(remote.recentHistory || [])) {
    if (!h || !h.code) continue;
    const prev = histMap.get(h.code);
    if (!prev || String(h.ts || "") > String(prev.ts || "")) histMap.set(h.code, h);
  }
  const recentHistory = Array.from(histMap.values())
    .sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || "")))
    .slice(0, 5);

  return {
    schemaVersion: 3,
    completedUnits: mergeTimestampMaps(remote.completedUnits, local.completedUnits),
    completedExperiments: mergeTimestampMaps(remote.completedExperiments, local.completedExperiments),
    readMaterials: mergeTimestampMaps(remote.readMaterials, local.readMaterials),
    quizAttempts: dedupAttempts(local.quizAttempts, remote.quizAttempts, 100),
    revisionAttempts: dedupAttempts(local.revisionAttempts, remote.revisionAttempts, 50),
    selectedBranch: local.selectedBranch || remote.selectedBranch || "IT",
    notes: mergedNotes,
    bookmarks: mergeTimestampMaps(remote.bookmarks, local.bookmarks),
    flashcards: mergedCards,
    flaggedMcqs: mergeTimestampMaps(remote.flaggedMcqs, local.flaggedMcqs),
    pyqStatus: mergeTimestampMaps(remote.pyqStatus, local.pyqStatus),
    pomodoro: {
      totalMinutes: Math.max(
        totalMinutes,
        Number(local.pomodoro.totalMinutes || 0),
        Number(remote.pomodoro.totalMinutes || 0)
      ),
      byCourse,
      sessions
    },
    streak: {
      current: Math.max(sc.current, Number(local.streak.current || 0), Number(remote.streak.current || 0)),
      longest: Math.max(sc.longest, Number(local.streak.longest || 0), Number(remote.streak.longest || 0)),
      lastDate: sc.lastDate || local.streak.lastDate || remote.streak.lastDate || "",
      dailyGoal: Number(local.streak.dailyGoal || remote.streak.dailyGoal || 2),
      dailyLog
    },
    recentHistory,
    examDates: Object.assign({}, remote.examDates, local.examDates),
    studyPlan:
      local.studyPlan && local.studyPlan.items && local.studyPlan.items.length ? local.studyPlan : remote.studyPlan,
    studentProfile: {
      name:
        (local.studentProfile && local.studentProfile.name) ||
        (remote.studentProfile && remote.studentProfile.name) ||
        "",
      roll:
        (local.studentProfile && local.studentProfile.roll) ||
        (remote.studentProfile && remote.studentProfile.roll) ||
        ""
    },
    mistakeVault: mergeTimestampMaps(remote.mistakeVault, local.mistakeVault),
    daily5: Object.assign({}, remote.daily5 || {}, local.daily5 || {}),
    lastBackupAt:
      String(local.lastBackupAt || "") > String(remote.lastBackupAt || "") ? local.lastBackupAt : remote.lastBackupAt
  };
}
