import { reportError } from "./diagnostics.js";
import { getRootPrefix } from "../storage/progress-store.js";

/** @type {Promise<any> | null} */
let dataPromise = null;
/** @type {any[] | null} */
let searchIndexCache = null;
/** @type {Map<string, any>} */
const practiceCache = new Map();

const SHORT_FALLBACK = {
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

/**
 * Fetches and parses JSON over HTTP(S).
 * @param {string} url
 * @returns {Promise<any>}
 */
export function fetchJson(url) {
  return fetch(url).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
    return r.json();
  });
}

/**
 * Loads page curriculum data (from `data/bundle.js` over `file://` or lazy JSON over HTTP).
 * @returns {Promise<any>}
 */
export function loadData() {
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
      s.onload = function () {
        resolve(window.CS_DATA);
      };
      s.onerror = function () {
        reject(new Error("Failed to load data/bundle.js"));
      };
      document.head.appendChild(s);
    });
    return dataPromise;
  }

  const page = document.body.getAttribute("data-page") || "home";
  const courseCode = document.body.getAttribute("data-course") || "";

  window.CS_DATA = {
    courses: null,
    pyq: null,
    materials: null,
    units: {},
    mcq: {},
    revision: {},
    practice: {},
    loadPractice: loadPractice
  };

  /** @type {Array<Promise<any>>} */
  const jobs = [
    fetchJson(root + "data/courses.json").then(function (d) {
      window.CS_DATA.courses = d;
    })
  ];

  if (page === "subject" && courseCode) {
    jobs.push(
      fetchJson(root + "data/units/" + courseCode + ".json").then(function (d) {
        window.CS_DATA.units[courseCode] = d;
      })
    );
    jobs.push(
      fetchJson(root + "data/mcq/" + courseCode + ".json").then(function (d) {
        window.CS_DATA.mcq[courseCode] = d;
      })
    );
    jobs.push(
      fetchJson(root + "data/revision/" + courseCode + ".json").then(function (d) {
        window.CS_DATA.revision[courseCode] = d;
      })
    );
    jobs.push(
      fetchJson(root + "data/materials/index.json")
        .then(function (d) {
          window.CS_DATA.materials = d;
        })
        .catch(function (err) {
          window.CS_DATA.materials = { totalFiles: 0, materials: [] };
          reportError("data:materials", err);
        })
    );
  } else if (page === "home" || page === "pyq" || page === "progress") {
    jobs.push(
      fetchJson(root + "data/pyq/index.json").then(function (d) {
        window.CS_DATA.pyq = d;
      })
    );
  } else if (page === "materials") {
    jobs.push(
      fetchJson(root + "data/materials/index.json").then(function (d) {
        window.CS_DATA.materials = d;
      })
    );
  }

  dataPromise = Promise.all(jobs).then(function () {
    if (page === "quick-glance" || page === "studio" || page === "cram") {
      const list = window.CS_DATA.courses.courses;
      return Promise.all(
        list.map(function (c) {
          const p1 = fetchJson(root + "data/units/" + c.code + ".json").then(function (d) {
            window.CS_DATA.units[c.code] = d;
          });
          const p2 =
            page === "studio"
              ? fetchJson(root + "data/mcq/" + c.code + ".json").then(function (d) {
                  window.CS_DATA.mcq[c.code] = d;
                })
              : Promise.resolve();
          return Promise.all([p1, p2]);
        })
      ).then(function () {
        return window.CS_DATA;
      });
    }
    return window.CS_DATA;
  });

  return dataPromise;
}

/**
 * Ensures unit metadata for a course is loaded into `window.CS_DATA.units`.
 * @param {string} code
 * @returns {Promise<any>}
 */
export function ensureUnitLoaded(code) {
  if (window.CS_DATA && window.CS_DATA.units && window.CS_DATA.units[code]) {
    return Promise.resolve(window.CS_DATA.units[code]);
  }
  const root = getRootPrefix();
  return fetchJson(root + "data/units/" + code + ".json").then(function (d) {
    if (!window.CS_DATA)
      window.CS_DATA = {
        courses: null,
        pyq: null,
        materials: null,
        units: {},
        mcq: {},
        revision: {},
        practice: {},
        loadPractice: loadPractice
      };
    window.CS_DATA.units[code] = d;
    return d;
  });
}

/**
 * Ensures MCQ bank for a course is loaded into `window.CS_DATA.mcq`.
 * @param {string} code
 * @returns {Promise<any>}
 */
export function ensureMcqLoaded(code) {
  if (window.CS_DATA && window.CS_DATA.mcq && window.CS_DATA.mcq[code]) {
    return Promise.resolve(window.CS_DATA.mcq[code]);
  }
  const root = getRootPrefix();
  return fetchJson(root + "data/mcq/" + code + ".json").then(function (d) {
    if (!window.CS_DATA)
      window.CS_DATA = {
        courses: null,
        pyq: null,
        materials: null,
        units: {},
        mcq: {},
        revision: {},
        practice: {},
        loadPractice: loadPractice
      };
    window.CS_DATA.mcq[code] = d;
    return d;
  });
}

/**
 * Builds search index dynamically when prebuilt JSON is absent or in `file://` mode.
 * @returns {any[]}
 */
export function buildFallbackIndex() {
  if (searchIndexCache) return searchIndexCache;
  const d = window.CS_DATA;
  if (!d || !d.courses) return [];
  /** @type {any[]} */
  const items = [];
  d.courses.courses.forEach(function (c) {
    items.push({
      k: "Course",
      c: c.code,
      t: c.code + " — " + c.title,
      x: (c.code + " " + c.title + " " + c.objectives.join(" ")).toLowerCase(),
      h: "pages/" + c.code + ".html"
    });
    const uData = d.units[c.code];
    if (uData && uData.units) {
      uData.units.forEach(function (u) {
        items.push({
          k: "Unit",
          c: c.code,
          t: c.code + " · " + u.title,
          x: (c.code + " " + u.title + " " + u.syllabusTopics + " " + u.summary).toLowerCase(),
          h: "pages/" + c.code + ".html#unit-" + u.unit
        });
        (u.questionBank || []).forEach(function (q) {
          items.push({
            k: "Question",
            c: c.code,
            t: q.question,
            x: (c.code + " " + q.id + " " + q.question + " " + q.hint).toLowerCase(),
            h: "pages/" + c.code + ".html#qb-" + q.id
          });
        });
      });
    }
    if (uData && uData.experiments) {
      uData.experiments.forEach(function (ex) {
        items.push({
          k: "Lab",
          c: c.code,
          t: c.code + " Exp " + ex.no + ": " + ex.title,
          x: (c.code + " exp " + ex.no + " " + ex.title + " " + ex.procedure).toLowerCase(),
          h: "pages/" + c.code + ".html#exp-" + ex.no
        });
      });
    }
    const mData = d.mcq[c.code];
    if (mData && mData.questions) {
      mData.questions.forEach(function (q) {
        items.push({
          k: "MCQ",
          c: c.code,
          t: q.question,
          x: (c.code + " " + q.topic + " " + q.question + " " + q.explanation).toLowerCase(),
          h: "pages/" + c.code + ".html#mcq-" + q.id
        });
      });
    }
  });
  if (d.pyq) {
    (d.pyq.officialPapers || []).forEach(function (p) {
      items.push({
        k: "PYQ",
        c: p.course,
        t: p.title + " (" + p.regulation + " · " + p.session + ")",
        x: (p.course + " " + p.legacyCode + " " + p.title + " " + p.mappedUnits).toLowerCase(),
        h: "pages/pyq.html?paper=" + p.id
      });
    });
    (d.pyq.samplePapers || []).forEach(function (s) {
      const qs = (s.partA || []).concat(s.partB || []).join(" ");
      items.push({
        k: "Sample Paper",
        c: s.course,
        t: s.title,
        x: (s.course + " " + s.title + " " + qs).toLowerCase(),
        h: "pages/pyq.html#" + s.id
      });
    });
  }
  if (d.materials && d.materials.materials) {
    d.materials.materials.forEach(function (m) {
      items.push({
        k: m.category || "Material",
        c: m.course,
        t: m.title + " (" + m.format + ")",
        x: (m.course + " " + m.unit + " " + m.topic + " " + m.title + " " + m.fileName).toLowerCase(),
        h: "pages/materials.html?id=" + encodeURIComponent(m.id)
      });
    });
  }
  searchIndexCache = items;
  return items;
}

/**
 * Loads precomputed search index JSON on HTTP, or builds fallback index.
 * @returns {Promise<any[]>}
 */
export function ensureSearchIndex() {
  if (searchIndexCache) return Promise.resolve(searchIndexCache);
  const root = getRootPrefix();
  if (location.protocol !== "file:") {
    return fetchJson(root + "data/search-index.json")
      .then(function (items) {
        searchIndexCache = items;
        return items;
      })
      .catch(function () {
        return buildFallbackIndex();
      });
  }
  return loadData().then(buildFallbackIndex);
}

/**
 * Loads structured practice questions for a course from `data/practice/<code>.json`,
 * falling back to `data/units/` + `data/mcq/` if missing or unreachable.
 * @param {string} courseCode
 * @returns {Promise<any>}
 */
export function loadPractice(courseCode) {
  const code = String(courseCode || "").trim();
  if (!code) return Promise.resolve({ courseCode: "", short: "", units: [] });
  if (practiceCache.has(code)) return Promise.resolve(practiceCache.get(code));
  if (window.CS_DATA && window.CS_DATA.practice && window.CS_DATA.practice[code]) {
    practiceCache.set(code, window.CS_DATA.practice[code]);
    return Promise.resolve(window.CS_DATA.practice[code]);
  }

  function buildFallbackPractice() {
    return Promise.all([
      ensureUnitLoaded(code).catch(function (err) {
        reportError("practice:fallback-units", err);
        return null;
      }),
      ensureMcqLoaded(code).catch(function (err) {
        reportError("practice:fallback-mcq", err);
        return null;
      })
    ]).then(function (pair) {
      const unitData = pair[0];
      const mcqData = pair[1];
      const courseMeta =
        window.CS_DATA && window.CS_DATA.courses && Array.isArray(window.CS_DATA.courses.courses)
          ? window.CS_DATA.courses.courses.find(function (c) {
              return c.code === code;
            })
          : null;
      const shortName = (courseMeta && courseMeta.short) || SHORT_FALLBACK[code] || code;
      const unitMap = new Map();
      if (unitData && Array.isArray(unitData.units)) {
        unitData.units.forEach(function (u) {
          const uNum = Number(u.unit) || 1;
          const qs = [];
          (u.questionBank || []).forEach(function (q, idx) {
            qs.push({
              id: q.id || code + "-fb-qb-" + uNum + "-" + (idx + 1),
              type: "short",
              difficulty: "Medium",
              topic: q.topic || u.title || "Core Concept",
              question: q.question || "",
              answerText: q.answer || q.solution || "",
              hint: q.hint || "",
              explanation: q.explanation || q.solution || ""
            });
          });
          unitMap.set(uNum, { unit: uNum, title: u.title || "Unit " + uNum, questions: qs });
        });
      }
      if (mcqData && Array.isArray(mcqData.questions)) {
        mcqData.questions.forEach(function (m, idx) {
          const uNum = Number(m.unit) || 1;
          if (!unitMap.has(uNum)) {
            unitMap.set(uNum, { unit: uNum, title: "Unit " + uNum, questions: [] });
          }
          const ansIdx = typeof m.answer === "number" ? m.answer : 0;
          const opts = Array.isArray(m.options) ? m.options : [];
          unitMap.get(uNum).questions.push({
            id: m.id || code + "-fb-mcq-" + uNum + "-" + (idx + 1),
            type: "mcq",
            difficulty: m.difficulty || "Medium",
            topic: m.topic || "Practice",
            question: m.question || "",
            options: opts,
            answer: ansIdx,
            answerText: opts[ansIdx] !== undefined ? String(opts[ansIdx]) : "",
            hint: "",
            explanation: m.explanation || ""
          });
        });
      }
      const units = Array.from(unitMap.values()).sort(function (a, b) {
        return Number(a.unit) - Number(b.unit);
      });
      const result = { courseCode: code, short: shortName, units: units, isFallback: true };
      practiceCache.set(code, result);
      if (window.CS_DATA) {
        if (!window.CS_DATA.practice) window.CS_DATA.practice = {};
        window.CS_DATA.practice[code] = result;
      }
      return result;
    });
  }

  if (location.protocol === "file:") {
    return buildFallbackPractice();
  }

  const root = getRootPrefix();
  const url = root + "data/practice/" + encodeURIComponent(code) + ".json";
  return fetchJson(url)
    .then(function (data) {
      if (!data || !Array.isArray(data.units)) {
        return buildFallbackPractice();
      }
      const sortedUnits = data.units.slice().sort(function (a, b) {
        return Number(a.unit) - Number(b.unit);
      });
      const normalized = {
        courseCode: data.courseCode || code,
        short: data.short || SHORT_FALLBACK[code] || code,
        units: sortedUnits
      };
      practiceCache.set(code, normalized);
      if (window.CS_DATA) {
        if (!window.CS_DATA.practice) window.CS_DATA.practice = {};
        window.CS_DATA.practice[code] = normalized;
      }
      return normalized;
    })
    .catch(function (err) {
      reportError("data:practice:" + code, err);
      return buildFallbackPractice();
    });
}

/**
 * Invokes callback once page data is loaded.
 * @param {(data: any) => void} cb
 */
export function whenReady(cb) {
  loadData()
    .then(function () {
      cb(window.CS_DATA);
    })
    .catch(function () {
      cb(window.CS_DATA);
    });
}
