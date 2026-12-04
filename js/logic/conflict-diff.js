/**
 * Pure timestamp-map merge helper favoring whichever entry has a newer timestamp.
 * @param {Record<string, any>|undefined} a
 * @param {Record<string, any>|undefined} b
 * @returns {Record<string, any>}
 */
export function mergeTimestampMaps(a, b) {
  const out = Object.assign({}, a || {});
  const src = b || {};
  Object.keys(src).forEach(function (k) {
    if (!out[k]) {
      out[k] = src[k];
      return;
    }
    const ta = typeof out[k] === "string" ? out[k] : (out[k] && (out[k].ts || out[k].date)) || "";
    const tb = typeof src[k] === "string" ? src[k] : (src[k] && (src[k].ts || src[k].date)) || "";
    if (String(tb) > String(ta)) out[k] = src[k];
  });
  return out;
}

/**
 * Deduplicate quiz/revision attempts by date, course, score, and total.
 * @param {Array<Record<string, any>>|undefined} listA
 * @param {Array<Record<string, any>>|undefined} listB
 * @param {number} cap
 * @returns {Array<Record<string, any>>}
 */
export function dedupAttempts(listA, listB, cap) {
  /** @type {Record<string, Record<string, any>>} */
  const map = {};
  (listA || []).concat(listB || []).forEach(function (it) {
    if (!it || typeof it !== "object") return;
    const key = [
      it.date || "",
      it.course || "",
      it.score != null ? it.score : "",
      it.total != null ? it.total : ""
    ].join("|");
    if (!map[key]) map[key] = it;
  });
  return Object.keys(map)
    .map(function (k) {
      return map[k];
    })
    .sort(function (x, y) {
      return String(y.date || "").localeCompare(String(x.date || ""));
    })
    .slice(0, cap);
}

/**
 * Recompute longest/current study streaks from a daily activity log map.
 * @param {Record<string, number>|undefined} dailyLog
 * @returns {{ current: number, longest: number, lastDate: string }}
 */
export function computeStreaks(dailyLog) {
  const days = Object.keys(dailyLog || {})
    .filter(function (d) {
      return (dailyLog && dailyLog[d] ? dailyLog[d] : 0) > 0;
    })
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
  return { current: run, longest: longest, lastDate: days[days.length - 1] };
}

/**
 * Create a normalized baseline object for cloud/local progress merging.
 * @param {Record<string, any>|undefined} raw
 * @returns {Record<string, any>}
 */
function withProgressDefaults(raw) {
  return Object.assign(
    {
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
    },
    raw || {}
  );
}

/**
 * Merge local and remote progress payloads without losing offline activity.
 * @param {Record<string, any>|undefined} localRaw
 * @param {Record<string, any>|undefined} remoteRaw
 * @returns {Record<string, any>}
 */
export function mergeProgress(localRaw, remoteRaw) {
  const l = withProgressDefaults(localRaw);
  const r = withProgressDefaults(remoteRaw);

  /** @type {Record<string, string>} */
  const mergedNotes = Object.assign({}, r.notes || {});
  Object.keys(l.notes || {}).forEach(function (k) {
    const lv = String(l.notes[k] || "").trim();
    const rv = String(mergedNotes[k] || "").trim();
    if (!lv) return;
    if (!rv || lv === rv) mergedNotes[k] = l.notes[k];
    else if (lv.indexOf(rv) !== -1) mergedNotes[k] = lv;
    else if (rv.indexOf(lv) !== -1) mergedNotes[k] = rv;
    else {
      const stamp = new Date().toISOString().slice(0, 10);
      mergedNotes[k] = lv + "\n\n--- Synced Note (" + stamp + ") ---\n" + rv;
    }
  });

  /** @type {Record<string, any>} */
  const mergedCards = Object.assign({}, r.flashcards || {});
  Object.keys(l.flashcards || {}).forEach(function (k) {
    const lv = l.flashcards[k];
    const rv = mergedCards[k];
    if (!rv) {
      mergedCards[k] = lv;
    } else {
      mergedCards[k] = {
        box: Math.max(Number(lv.box || 1), Number(rv.box || 1)),
        due: Math.max(Number(lv.due || lv.nextReview || 0), Number(rv.due || rv.nextReview || 0))
      };
    }
  });

  /** @type {Record<string, any>} */
  const pomoMap = {};
  ((l.pomodoro && l.pomodoro.sessions) || [])
    .concat((r.pomodoro && r.pomodoro.sessions) || [])
    .forEach(function (/** @type {Record<string, any>} */ s) {
      if (!s || typeof s !== "object") return;
      const key = [s.date || "", s.course || "", s.minutes || 0].join("|");
      if (!pomoMap[key]) pomoMap[key] = s;
    });
  const sessions = Object.keys(pomoMap)
    .map(function (k) {
      return pomoMap[k];
    })
    .sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    })
    .slice(0, 50);
  /** @type {Record<string, number>} */
  const byCourse = {};
  let totalMinutes = 0;
  sessions.forEach(function (s) {
    const mins = Number(s.minutes || 0);
    if (mins > 0 && s.course) {
      byCourse[s.course] = (byCourse[s.course] || 0) + mins;
      totalMinutes += mins;
    }
  });

  /** @type {Record<string, number>} */
  const dailyLog = Object.assign({}, (r.streak && r.streak.dailyLog) || {});
  Object.keys((l.streak && l.streak.dailyLog) || {}).forEach(function (day) {
    dailyLog[day] = Math.max(Number(dailyLog[day] || 0), Number(l.streak.dailyLog[day] || 0));
  });
  const sc = computeStreaks(dailyLog);

  /** @type {Record<string, any>} */
  const histMap = {};
  (l.recentHistory || []).concat(r.recentHistory || []).forEach(function (/** @type {Record<string, any>} */ h) {
    if (!h || !h.code) return;
    if (!histMap[h.code] || String(h.ts || "") > String(histMap[h.code].ts || "")) histMap[h.code] = h;
  });
  const recentHistory = Object.keys(histMap)
    .map(function (k) {
      return histMap[k];
    })
    .sort(function (a, b) {
      return String(b.ts || "").localeCompare(String(a.ts || ""));
    })
    .slice(0, 5);

  return {
    schemaVersion: 3,
    completedUnits: mergeTimestampMaps(r.completedUnits, l.completedUnits),
    completedExperiments: mergeTimestampMaps(r.completedExperiments, l.completedExperiments),
    readMaterials: mergeTimestampMaps(r.readMaterials, l.readMaterials),
    quizAttempts: dedupAttempts(l.quizAttempts, r.quizAttempts, 100),
    revisionAttempts: dedupAttempts(l.revisionAttempts, r.revisionAttempts, 50),
    selectedBranch: l.selectedBranch || r.selectedBranch || "IT",
    notes: mergedNotes,
    bookmarks: mergeTimestampMaps(r.bookmarks, l.bookmarks),
    flashcards: mergedCards,
    flaggedMcqs: mergeTimestampMaps(r.flaggedMcqs, l.flaggedMcqs),
    pyqStatus: mergeTimestampMaps(r.pyqStatus, l.pyqStatus),
    pomodoro: {
      totalMinutes: Math.max(
        totalMinutes,
        Number((l.pomodoro && l.pomodoro.totalMinutes) || 0),
        Number((r.pomodoro && r.pomodoro.totalMinutes) || 0)
      ),
      byCourse: byCourse,
      sessions: sessions
    },
    streak: {
      current: Math.max(
        sc.current,
        Number((l.streak && l.streak.current) || 0),
        Number((r.streak && r.streak.current) || 0)
      ),
      longest: Math.max(
        sc.longest,
        Number((l.streak && l.streak.longest) || 0),
        Number((r.streak && r.streak.longest) || 0)
      ),
      lastDate: sc.lastDate || (l.streak && l.streak.lastDate) || (r.streak && r.streak.lastDate) || "",
      dailyGoal: Number((l.streak && l.streak.dailyGoal) || (r.streak && r.streak.dailyGoal) || 2),
      dailyLog: dailyLog
    },
    recentHistory: recentHistory,
    examDates: Object.assign({}, r.examDates || {}, l.examDates || {}),
    studyPlan: l.studyPlan && l.studyPlan.items && l.studyPlan.items.length ? l.studyPlan : r.studyPlan,
    studentProfile: {
      name: (l.studentProfile && l.studentProfile.name) || (r.studentProfile && r.studentProfile.name) || "",
      roll: (l.studentProfile && l.studentProfile.roll) || (r.studentProfile && r.studentProfile.roll) || ""
    },
    mistakeVault: mergeTimestampMaps(r.mistakeVault, l.mistakeVault),
    daily5: Object.assign({}, r.daily5 || {}, l.daily5 || {}),
    lastBackupAt: String(l.lastBackupAt || "") > String(r.lastBackupAt || "") ? l.lastBackupAt : r.lastBackupAt
  };
}

/**
 * Identify conflicting editable fields between local and remote progress payloads.
 * @param {Record<string, any>|undefined} localRaw
 * @param {Record<string, any>|undefined} remoteRaw
 * @returns {Array<{ id: string, kind: string, fieldKey: string, label: string, localVal: string, cloudVal: string, canKeepBoth: boolean }>}
 */
export function detectSyncConflicts(localRaw, remoteRaw) {
  const l = localRaw || {};
  const r = remoteRaw || {};
  /** @type {Array<{ id: string, kind: string, fieldKey: string, label: string, localVal: string, cloudVal: string, canKeepBoth: boolean }>} */
  const conflicts = [];

  const lNotes = l.notes || {};
  const rNotes = r.notes || {};
  Object.keys(rNotes).forEach(function (k) {
    const lv = String(lNotes[k] || "").trim();
    const rv = String(rNotes[k] || "").trim();
    if (lv && rv && lv !== rv && lv.indexOf(rv) === -1 && rv.indexOf(lv) === -1) {
      conflicts.push({
        id: "note:" + k,
        kind: "note",
        fieldKey: k,
        label: "Unit Notes (" + k + ")",
        localVal: lv,
        cloudVal: rv,
        canKeepBoth: true
      });
    }
  });

  if (l.selectedBranch && r.selectedBranch && l.selectedBranch !== r.selectedBranch) {
    conflicts.push({
      id: "selectedBranch",
      kind: "selectedBranch",
      fieldKey: "selectedBranch",
      label: "Selected Branch",
      localVal: l.selectedBranch,
      cloudVal: r.selectedBranch,
      canKeepBoth: false
    });
  }

  const lp = l.studentProfile || {};
  const rp = r.studentProfile || {};
  if ((lp.name && rp.name && lp.name !== rp.name) || (lp.roll && rp.roll && lp.roll !== rp.roll)) {
    conflicts.push({
      id: "studentProfile",
      kind: "studentProfile",
      fieldKey: "studentProfile",
      label: "Student Profile (Name / Roll No.)",
      localVal: (lp.name || "—") + " · " + (lp.roll || "—"),
      cloudVal: (rp.name || "—") + " · " + (rp.roll || "—"),
      canKeepBoth: false
    });
  }

  const lDates = l.examDates || {};
  const rDates = r.examDates || {};
  Object.keys(rDates).forEach(function (code) {
    if (lDates[code] && rDates[code] && lDates[code] !== rDates[code]) {
      conflicts.push({
        id: "examDate:" + code,
        kind: "examDate",
        fieldKey: code,
        label: "Exam Countdown (" + code + ")",
        localVal: lDates[code],
        cloudVal: rDates[code],
        canKeepBoth: false
      });
    }
  });

  return conflicts;
}

/**
 * Apply user-selected resolutions ("local", "cloud", or "both") on top of merged progress.
 * @param {Record<string, any>|undefined} localRaw
 * @param {Record<string, any>|undefined} remoteRaw
 * @param {Record<string, string>|undefined} choices
 * @returns {Record<string, any>}
 */
export function applyConflictChoices(localRaw, remoteRaw, choices) {
  const merged = mergeProgress(localRaw, remoteRaw);
  const l = localRaw || {};
  const r = remoteRaw || {};
  const pickMap = choices || {};

  Object.keys(pickMap).forEach(function (id) {
    const choice = pickMap[id];
    if (id.indexOf("note:") === 0) {
      const key = id.slice(5);
      const lv = (l.notes && l.notes[key]) || "";
      const rv = (r.notes && r.notes[key]) || "";
      if (choice === "local") merged.notes[key] = lv;
      else if (choice === "cloud") merged.notes[key] = rv;
      else if (choice === "both") {
        const stamp = new Date().toISOString().slice(0, 10);
        merged.notes[key] = String(lv).trim() + "\n\n--- Cloud Note (" + stamp + ") ---\n" + String(rv).trim();
      }
    } else if (id === "selectedBranch") {
      merged.selectedBranch =
        choice === "cloud" ? r.selectedBranch || merged.selectedBranch : l.selectedBranch || merged.selectedBranch;
    } else if (id === "studentProfile") {
      const src = choice === "cloud" ? r.studentProfile || {} : l.studentProfile || {};
      merged.studentProfile = { name: src.name || "", roll: src.roll || "" };
    } else if (id.indexOf("examDate:") === 0) {
      const c = id.slice(9);
      if (!merged.examDates) merged.examDates = {};
      merged.examDates[c] = choice === "cloud" ? r.examDates && r.examDates[c] : l.examDates && l.examDates[c];
    }
  });
  return merged;
}
