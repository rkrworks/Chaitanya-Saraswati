(function () {
  const OFFLINE_CACHE = "cs-offline-materials-v1";
  const SAVED_COURSES_KEY = "cs_offline_courses_v1";
  const PRACTICE_DONE_KEY = "cs_practice_done_v1";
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

  let pdfjsPromise = null;
  let modalEl = null;
  let currentPdfDoc = null;
  let currentLoadingTask = null;
  let currentOpts = null;
  let currentZoom = 1.0;
  let currentPage = 1;
  let viewMode = "scroll";
  let filterMode = "normal";
  let historyPushed = false;
  let openGeneration = 0;
  let pageObserver = null;
  let stageScrollRaf = 0;
  let basePageWidth = 612;
  let currentUnitRatio = 1.414;
  let practiceOpen = false;
  let practiceData = null;
  let practiceLoading = false;
  let practiceActiveUnit = 1;
  let practiceTypeFilter = "all";
  const practiceCache = new Map();
  const mcqSelections = new Map();
  const activeRenderTasks = new Map();
  const renderedZoomMap = new Map();
  let pageSlots = [];

  function reportIssue(tag, err) {
    if (window.CS && typeof window.CS.reportError === "function") {
      window.CS.reportError(tag, err);
    }
  }

  function esc(str) {
    const s = String(str === undefined || str === null ? "" : str);
    if (window.CS && typeof window.CS.escapeHtml === "function") {
      return window.CS.escapeHtml(s);
    }
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtMath(str) {
    const s = String(str === undefined || str === null ? "" : str);
    if (window.CS && typeof window.CS.formatMath === "function") {
      return window.CS.formatMath(s);
    }
    return esc(s);
  }

  function getRoot() {
    if (window.CS && typeof window.CS.getRootPrefix === "function") {
      return window.CS.getRootPrefix();
    }
    return location.pathname.indexOf("/pages/") !== -1 ? "../" : "";
  }

  function decodeSegmentSafe(seg) {
    try {
      return decodeURIComponent(seg);
    } catch (e) {
      reportIssue("reader:decode-segment", e);
      return seg;
    }
  }

  function safeEncodeUrl(rawUrl) {
    const str = String(rawUrl || "").trim();
    if (!str) return "";
    if (/^(blob|data):/i.test(str)) return str;
    let prefix = "";
    let rest = str;
    const protoMatch = str.match(/^(https?:)(\/\/[^/]+)(.*)$/i);
    if (protoMatch) {
      prefix = protoMatch[1] + protoMatch[2];
      rest = protoMatch[3] || "/";
    }
    let suffix = "";
    const hashIdx = rest.indexOf("#");
    if (hashIdx !== -1) {
      suffix = rest.slice(hashIdx);
      rest = rest.slice(0, hashIdx);
    }
    const qIdx = rest.indexOf("?");
    if (qIdx !== -1) {
      suffix = rest.slice(qIdx) + suffix;
      rest = rest.slice(0, qIdx);
    }
    const encoded = rest
      .split("/")
      .map(function (seg) {
        if (!seg || seg === "." || seg === "..") return seg;
        return encodeURIComponent(decodeSegmentSafe(seg));
      })
      .join("/");
    return prefix + encoded + suffix;
  }

  function parseUnitNumber(rawUnit) {
    if (typeof rawUnit === "number" && Number.isFinite(rawUnit) && rawUnit > 0) {
      return Math.floor(rawUnit);
    }
    const s = String(rawUnit || "").trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return Number(s);
    const romanMap = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
    const unitMatch = s.match(/\b(?:unit|module)\s*([ivx]+|\d+)\b/i);
    if (unitMatch) {
      const token = unitMatch[1].toUpperCase();
      if (romanMap[token]) return romanMap[token];
      const num = Number(token);
      if (Number.isFinite(num) && num > 0) return num;
    }
    return null;
  }

  function getCourseShort(code, provided) {
    if (provided) return String(provided);
    if (window.CS_DATA && window.CS_DATA.courses && Array.isArray(window.CS_DATA.courses.courses)) {
      const match = window.CS_DATA.courses.courses.find(function (c) {
        return c.code === code;
      });
      if (match && match.short) return match.short;
    }
    return SHORT_FALLBACK[code] || code || "";
  }

  function isLabCourse(code) {
    return ["26PYC02", "26EGC02", "26CSC02", "26MEC02", "26ECC41"].indexOf(String(code || "")) !== -1;
  }

  function getStudyGuideUrl(code, unitNum) {
    if (!code || !unitNum) return "";
    return (
      getRoot() +
      "study-guides/" +
      encodeURIComponent(code) +
      "/" +
      encodeURIComponent(code + "-unit-" + unitNum + ".pdf")
    );
  }

  function isSameResource(urlA, urlB) {
    try {
      const a = new URL(safeEncodeUrl(urlA), location.href).href;
      const b = new URL(safeEncodeUrl(urlB), location.href).href;
      return a === b;
    } catch (e) {
      reportIssue("reader:compare-url", e);
      return false;
    }
  }

  function getDoneMap() {
    try {
      const raw = JSON.parse(localStorage.getItem(PRACTICE_DONE_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (e) {
      reportIssue("reader:read-practice-done", e);
      return {};
    }
  }

  function saveDoneMap(map) {
    try {
      localStorage.setItem(PRACTICE_DONE_KEY, JSON.stringify(map));
    } catch (e) {
      reportIssue("reader:save-practice-done", e);
    }
  }

  function isQuestionDone(qid) {
    const map = getDoneMap();
    return Boolean(map[qid]);
  }

  function toggleQuestionDone(qid) {
    const map = getDoneMap();
    if (map[qid]) delete map[qid];
    else map[qid] = true;
    saveDoneMap(map);
    return Boolean(map[qid]);
  }

  function loadPdfJs() {
    if (pdfjsPromise) return pdfjsPromise;
    if (location.protocol === "file:") {
      return Promise.reject(new Error("PDF.js module worker is unavailable over file:// protocol."));
    }
    const root = getRoot();
    const libUrl = new URL(root + "assets/vendor/pdfjs/pdf.min.mjs", location.href).href;
    const workerUrl = new URL(root + "assets/vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
    pdfjsPromise = import(libUrl)
      .then(function (mod) {
        if (mod && mod.GlobalWorkerOptions) {
          mod.GlobalWorkerOptions.workerSrc = workerUrl;
        }
        return mod;
      })
      .catch(function (err) {
        pdfjsPromise = null;
        reportIssue("reader:load-pdfjs", err);
        throw err;
      });
    return pdfjsPromise;
  }

  function cancelAllRenderTasks() {
    activeRenderTasks.forEach(function (task) {
      if (task && typeof task.cancel === "function") {
        try {
          task.cancel();
        } catch (e) {
          reportIssue("reader:cancel-render", e);
        }
      }
    });
    activeRenderTasks.clear();
  }

  function cleanupDocumentResources() {
    cancelAllRenderTasks();
    renderedZoomMap.clear();
    pageSlots = [];
    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }
    if (currentLoadingTask && typeof currentLoadingTask.destroy === "function") {
      try {
        currentLoadingTask.destroy();
      } catch (e) {
        reportIssue("reader:destroy-loading-task", e);
      }
    }
    currentLoadingTask = null;
    if (currentPdfDoc && typeof currentPdfDoc.destroy === "function") {
      try {
        const res = currentPdfDoc.destroy();
        if (res && typeof res.catch === "function") {
          res.catch(function (err) {
            reportIssue("reader:destroy-doc", err);
          });
        }
      } catch (e) {
        reportIssue("reader:destroy-doc-sync", e);
      }
    }
    currentPdfDoc = null;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement("div");
    modalEl.id = "csMobileReaderModal";
    modalEl.className = "reader-backdrop no-print";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-label", "Document Study Reader");
    modalEl.innerHTML =
      '<div class="reader-topbar">' +
      '<button type="button" id="mrCloseBtn" class="btn btn--sm btn--secondary" aria-label="Close reader">Back</button>' +
      '<div class="reader-title-group">' +
      '<div id="mrTitle" class="reader-title">Document</div>' +
      '<div id="mrSubtitle" class="reader-subtitle" hidden></div>' +
      "</div>" +
      '<div class="reader-toolbar-group">' +
      '<button type="button" id="mrQuestionsTopBtn" class="btn btn--sm btn--secondary" aria-pressed="false" hidden>Questions</button>' +
      '<button type="button" id="mrReadToggle" class="btn btn--sm btn--secondary" hidden>Mark Read</button>' +
      '<button type="button" id="mrFullscreenBtn" class="btn btn--sm btn--secondary hide-xs" aria-label="Toggle fullscreen">Expand</button>' +
      '<a id="mrDownloadLink" class="btn btn--sm btn--primary" href="#" download>Save</a>' +
      "</div>" +
      "</div>" +
      '<div id="mrSplit" class="reader-split">' +
      '<div class="reader-pdf-pane">' +
      '<div id="mrStage" class="reader-stage"></div>' +
      '<div class="reader-toolbar">' +
      '<div class="reader-toolbar-group">' +
      '<button type="button" id="mrPrevPage" class="btn btn--sm btn--secondary" aria-label="Previous page">Prev</button>' +
      '<span class="reader-page-jump">' +
      '<input id="mrPageInput" class="reader-page-input" type="number" min="1" value="1" aria-label="Jump to page">' +
      '<span id="mrPageTotal">/ 1</span>' +
      "</span>" +
      '<button type="button" id="mrNextPage" class="btn btn--sm btn--secondary" aria-label="Next page">Next</button>' +
      "</div>" +
      '<div class="reader-toolbar-group">' +
      '<button type="button" id="mrZoomOut" class="btn btn--sm btn--secondary" aria-label="Zoom out">-</button>' +
      '<button type="button" id="mrZoomReadout" class="btn btn--sm btn--secondary mono" aria-label="Reset zoom to 100%">100%</button>' +
      '<button type="button" id="mrZoomIn" class="btn btn--sm btn--secondary" aria-label="Zoom in">+</button>' +
      '<button type="button" id="mrZoomFit" class="btn btn--sm btn--secondary">Fit</button>' +
      '<button type="button" id="mrModeBtn" class="btn btn--sm btn--secondary" title="Toggle continuous scroll or single page">Scroll</button>' +
      '<button type="button" id="mrFilterBtn" class="btn btn--sm btn--secondary" aria-label="Cycle reading filter">Normal</button>' +
      '<button type="button" id="mrQuestionsBtn" class="btn btn--sm btn--secondary" aria-pressed="false" hidden>Questions</button>' +
      '<a id="mrExternalLink" class="btn btn--sm btn--secondary" href="#" target="_blank" rel="noopener">Open</a>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<aside id="mrPracticePane" class="reader-practice-pane" aria-label="Practice Questions">' +
      '<div id="mrPracticeHeader" class="reader-practice-header"></div>' +
      '<div id="mrPracticeBody" class="reader-practice-body"></div>' +
      "</aside>" +
      "</div>";
    document.body.appendChild(modalEl);

    document.getElementById("mrCloseBtn").addEventListener("click", closeReader);
    document.getElementById("mrPrevPage").addEventListener("click", function () {
      goToPage(currentPage - 1);
    });
    document.getElementById("mrNextPage").addEventListener("click", function () {
      goToPage(currentPage + 1);
    });
    const pageInput = /** @type {HTMLInputElement} */ (document.getElementById("mrPageInput"));
    pageInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        goToPage(Number(pageInput.value) || 1);
        pageInput.blur();
      }
    });
    pageInput.addEventListener("change", function () {
      goToPage(Number(pageInput.value) || 1);
    });

    document.getElementById("mrZoomOut").addEventListener("click", function () {
      setZoom(currentZoom - 0.2);
    });
    document.getElementById("mrZoomIn").addEventListener("click", function () {
      setZoom(currentZoom + 0.2);
    });
    document.getElementById("mrZoomFit").addEventListener("click", function () {
      setZoom(1.0);
    });
    document.getElementById("mrZoomReadout").addEventListener("click", function () {
      setZoom(1.0);
    });
    document.getElementById("mrModeBtn").addEventListener("click", function () {
      viewMode = viewMode === "scroll" ? "single" : "scroll";
      syncModeButton();
      if (currentPdfDoc) {
        buildPdfStage();
      }
    });
    document.getElementById("mrFilterBtn").addEventListener("click", function () {
      filterMode = filterMode === "normal" ? "sepia" : filterMode === "sepia" ? "night" : "normal";
      applyFilterMode();
    });
    document.getElementById("mrFullscreenBtn").addEventListener("click", toggleFullscreen);
    document.getElementById("mrQuestionsTopBtn").addEventListener("click", function () {
      toggleQuestionsPane();
    });
    document.getElementById("mrQuestionsBtn").addEventListener("click", function () {
      toggleQuestionsPane();
    });
    document.getElementById("mrReadToggle").addEventListener("click", function () {
      if (!currentOpts || !currentOpts.matId || !window.CS) return;
      const nowRead = window.CS.toggleMaterialRead(currentOpts.matId);
      syncReadButton(nowRead);
      window.dispatchEvent(new CustomEvent("cs:material-read-changed"));
    });

    const stage = document.getElementById("mrStage");
    stage.addEventListener(
      "scroll",
      function () {
        if (viewMode !== "scroll" || !currentPdfDoc || pageSlots.length === 0) return;
        if (!stageScrollRaf) {
          stageScrollRaf = window.requestAnimationFrame(updateCurrentPageFromScroll);
        }
      },
      { passive: true }
    );

    window.addEventListener("popstate", function () {
      if (modalEl && modalEl.classList.contains("open")) {
        historyPushed = false;
        closeReaderInternal();
      }
    });
    document.addEventListener("fullscreenchange", syncFullscreenButton);
    document.addEventListener("keydown", handleReaderKeydown);
    return modalEl;
  }

  function handleReaderKeydown(e) {
    if (!modalEl || !modalEl.classList.contains("open")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeReader();
      return;
    }
    const target = e.target;
    if (target instanceof HTMLElement) {
      const tag = target.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable) {
        return;
      }
    }
    if (e.key === "ArrowLeft" || e.key === "PageUp") {
      if (currentPdfDoc) {
        e.preventDefault();
        goToPage(currentPage - 1);
      }
    } else if (e.key === "ArrowRight" || e.key === "PageDown") {
      if (currentPdfDoc) {
        e.preventDefault();
        goToPage(currentPage + 1);
      }
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      setZoom(currentZoom + 0.2);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      setZoom(currentZoom - 0.2);
    } else if (e.key === "0") {
      e.preventDefault();
      setZoom(1.0);
    } else if ((e.key === "q" || e.key === "Q") && currentOpts && currentOpts.courseCode) {
      e.preventDefault();
      toggleQuestionsPane();
    }
  }

  function toggleFullscreen() {
    if (!modalEl) return;
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(function (err) {
          reportIssue("reader:exit-fullscreen", err);
        });
      } else if (typeof modalEl.requestFullscreen === "function") {
        modalEl.requestFullscreen().catch(function (err) {
          reportIssue("reader:enter-fullscreen", err);
        });
      }
    } catch (e) {
      reportIssue("reader:fullscreen", e);
    }
  }

  function syncFullscreenButton() {
    const btn = document.getElementById("mrFullscreenBtn");
    if (!btn) return;
    btn.textContent = document.fullscreenElement ? "Shrink" : "Expand";
  }

  function applyFilterMode() {
    const stage = document.getElementById("mrStage");
    const btn = document.getElementById("mrFilterBtn");
    if (stage) {
      stage.classList.toggle("night-invert", filterMode === "night");
      stage.classList.toggle("sepia-filter", filterMode === "sepia");
    }
    if (btn) {
      btn.textContent = filterMode === "night" ? "Night" : filterMode === "sepia" ? "Sepia" : "Normal";
      btn.className = "btn btn--sm " + (filterMode === "normal" ? "btn--secondary" : "btn--primary");
    }
  }

  function syncModeButton() {
    const btn = document.getElementById("mrModeBtn");
    if (!btn) return;
    btn.textContent = viewMode === "scroll" ? "Scroll" : "Single";
    btn.className = "btn btn--sm " + (viewMode === "scroll" ? "btn--secondary" : "btn--primary");
  }

  function syncReadButton(isRead) {
    const readBtn = document.getElementById("mrReadToggle");
    if (!readBtn) return;
    readBtn.textContent = isRead ? "Read" : "Mark Read";
    readBtn.className = "btn btn--sm " + (isRead ? "btn--primary" : "btn--secondary");
    readBtn.setAttribute("aria-pressed", isRead ? "true" : "false");
  }

  function syncPageControls(pageNum, totalPages) {
    const inp = /** @type {HTMLInputElement | null} */ (document.getElementById("mrPageInput"));
    const tot = document.getElementById("mrPageTotal");
    const prev = /** @type {HTMLButtonElement | null} */ (document.getElementById("mrPrevPage"));
    const next = /** @type {HTMLButtonElement | null} */ (document.getElementById("mrNextPage"));
    if (inp) {
      inp.value = String(pageNum);
      inp.max = String(Math.max(1, totalPages));
      inp.disabled = totalPages <= 1;
    }
    if (tot) tot.textContent = "/ " + Math.max(1, totalPages);
    if (prev) prev.disabled = pageNum <= 1 || totalPages <= 1;
    if (next) next.disabled = pageNum >= totalPages || totalPages <= 1;
  }

  function syncZoomReadout() {
    const el = document.getElementById("mrZoomReadout");
    if (el) el.textContent = Math.round(currentZoom * 100) + "%";
  }

  function getQuestionCountForActiveUnit() {
    if (!practiceData || !Array.isArray(practiceData.units)) return 0;
    const found = practiceData.units.find(function (u) {
      return Number(u.unit) === Number(practiceActiveUnit);
    });
    return found && Array.isArray(found.questions) ? found.questions.length : 0;
  }

  function syncQuestionsButtons() {
    const hasCourse = Boolean(currentOpts && currentOpts.courseCode);
    const count = getQuestionCountForActiveUnit();
    const label = count > 0 ? "Questions (" + count + ")" : "Questions";
    ["mrQuestionsTopBtn", "mrQuestionsBtn"].forEach(function (id) {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.hidden = !hasCourse;
      btn.textContent = practiceOpen && window.innerWidth <= 1023 ? "Back to PDF" : label;
      btn.setAttribute("aria-pressed", practiceOpen ? "true" : "false");
      btn.className = "btn btn--sm " + (practiceOpen ? "btn--primary" : "btn--secondary");
    });
    const split = document.getElementById("mrSplit");
    if (split) split.classList.toggle("is-practice-open", hasCourse && practiceOpen);
  }

  function setZoom(nextZoom) {
    const clamped = Math.max(0.5, Math.min(2.6, Math.round(nextZoom * 100) / 100));
    if (clamped === currentZoom) return;
    currentZoom = clamped;
    syncZoomReadout();
    const stage = document.getElementById("mrStage");
    if (currentPdfDoc) {
      buildPdfStage();
    } else if (stage) {
      const img = stage.querySelector("img");
      if (img instanceof HTMLImageElement) {
        img.style.width = Math.round(currentZoom * 100) + "%";
        img.style.maxWidth = currentZoom > 1 ? "none" : "100%";
      }
    }
  }

  function updateCurrentPageFromScroll() {
    stageScrollRaf = 0;
    const stage = document.getElementById("mrStage");
    if (!stage || pageSlots.length === 0) return;
    const stageRect = stage.getBoundingClientRect();
    const targetY = stageRect.top + stageRect.height * 0.32;
    let bestPage = currentPage;
    let bestDist = Infinity;
    for (let i = 0; i < pageSlots.length; i++) {
      const slot = pageSlots[i];
      const r = slot.getBoundingClientRect();
      if (r.top <= targetY && r.bottom >= targetY) {
        bestPage = i + 1;
        break;
      }
      const dist = Math.abs(r.top - targetY);
      if (dist < bestDist) {
        bestDist = dist;
        bestPage = i + 1;
      }
    }
    if (bestPage !== currentPage) {
      currentPage = bestPage;
      syncPageControls(currentPage, currentPdfDoc ? currentPdfDoc.numPages : 1);
    }
  }

  function goToPage(pageNum) {
    if (!currentPdfDoc) return;
    const total = currentPdfDoc.numPages;
    const next = Math.max(1, Math.min(total, Math.floor(pageNum)));
    currentPage = next;
    syncPageControls(next, total);
    if (viewMode === "single") {
      buildPdfStage();
      return;
    }
    const slot = pageSlots[next - 1];
    if (slot) {
      slot.scrollIntoView({ behavior: "auto", block: "start" });
      renderPageIntoSlot(next, slot, openGeneration);
    }
  }

  function computeTargetSize(stageWidth, pageRatio) {
    const availW = Math.max(260, Math.min(960, stageWidth - 32));
    const cssW = Math.round(availW * currentZoom);
    const cssH = Math.round(cssW * pageRatio);
    return { availW: availW, cssW: cssW, cssH: cssH };
  }

  function renderPageIntoSlot(pageNum, slot, gen) {
    if (!currentPdfDoc || gen !== openGeneration) return;
    if (renderedZoomMap.get(pageNum) === currentZoom) return;
    const existingTask = activeRenderTasks.get(pageNum);
    if (existingTask && typeof existingTask.cancel === "function") {
      try {
        existingTask.cancel();
      } catch (e) {
        reportIssue("reader:cancel-page-render", e);
      }
      activeRenderTasks.delete(pageNum);
    }
    const stage = document.getElementById("mrStage");
    const stageW = (stage && stage.clientWidth) || window.innerWidth;
    currentPdfDoc
      .getPage(pageNum)
      .then(function (page) {
        if (!currentPdfDoc || gen !== openGeneration || !slot.isConnected) return;
        const baseVp = page.getViewport({ scale: 1 });
        const ratio = baseVp.height / Math.max(1, baseVp.width);
        const dims = computeTargetSize(stageW, ratio);
        const dpr = Math.min(2.5, window.devicePixelRatio || 1);
        const fitScale = dims.availW / Math.max(1, baseVp.width);
        const renderScale = fitScale * currentZoom * dpr;
        const vp = page.getViewport({ scale: renderScale });

        slot.style.width = dims.cssW + "px";
        slot.style.height = dims.cssH + "px";
        let canvas = slot.querySelector("canvas");
        if (!canvas) {
          canvas = document.createElement("canvas");
          slot.insertBefore(canvas, slot.firstChild);
        }
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        canvas.style.width = dims.cssW + "px";
        canvas.style.height = dims.cssH + "px";

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const task = page.render({ canvasContext: ctx, viewport: vp });
        activeRenderTasks.set(pageNum, task);
        return task.promise
          .then(function () {
            if (activeRenderTasks.get(pageNum) === task) activeRenderTasks.delete(pageNum);
            if (gen === openGeneration) renderedZoomMap.set(pageNum, currentZoom);
          })
          .catch(function (err) {
            if (activeRenderTasks.get(pageNum) === task) activeRenderTasks.delete(pageNum);
            if (err && err.name === "RenderingCancelledException") return;
            reportIssue("reader:render-page-" + pageNum, err);
          });
      })
      .catch(function (err) {
        if (gen !== openGeneration) return;
        reportIssue("reader:get-page-" + pageNum, err);
      });
  }

  function buildPdfStage() {
    if (!currentPdfDoc) return;
    const stage = document.getElementById("mrStage");
    if (!stage) return;
    cancelAllRenderTasks();
    renderedZoomMap.clear();
    pageSlots = [];
    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }

    const total = currentPdfDoc.numPages;
    const gen = openGeneration;
    const dims = computeTargetSize(stage.clientWidth || window.innerWidth, currentUnitRatio);
    stage.innerHTML = "";
    stage.classList.toggle("is-single-page", viewMode === "single");
    syncPageControls(currentPage, total);
    syncZoomReadout();

    if (viewMode === "single") {
      const slot = document.createElement("div");
      slot.className = "reader-page-wrap";
      slot.setAttribute("data-page-num", String(currentPage));
      slot.style.width = dims.cssW + "px";
      slot.style.height = dims.cssH + "px";
      const badge = document.createElement("span");
      badge.className = "reader-page-badge";
      badge.textContent = currentPage + " / " + total;
      slot.appendChild(badge);
      stage.appendChild(slot);
      pageSlots = [slot];
      stage.scrollTop = 0;
      renderPageIntoSlot(currentPage, slot, gen);
      return;
    }

    const frag = document.createDocumentFragment();
    for (let p = 1; p <= total; p++) {
      const slot = document.createElement("div");
      slot.className = "reader-page-wrap";
      slot.setAttribute("data-page-num", String(p));
      slot.style.width = dims.cssW + "px";
      slot.style.height = dims.cssH + "px";
      const badge = document.createElement("span");
      badge.className = "reader-page-badge";
      badge.textContent = p + " / " + total;
      slot.appendChild(badge);
      frag.appendChild(slot);
      pageSlots.push(slot);
    }
    stage.appendChild(frag);

    if (typeof IntersectionObserver === "function") {
      pageObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            const slotEl = entry.target;
            const pNum = Number(slotEl.getAttribute("data-page-num") || "0");
            if (pNum >= 1 && pNum <= total) {
              renderPageIntoSlot(pNum, slotEl, gen);
            }
          });
        },
        { root: stage, rootMargin: "360px 0px", threshold: 0.01 }
      );
      pageSlots.forEach(function (slotEl) {
        pageObserver.observe(slotEl);
      });
    } else {
      const maxEager = Math.min(total, 6);
      for (let i = 1; i <= maxEager; i++) {
        renderPageIntoSlot(i, pageSlots[i - 1], gen);
      }
    }

    if (currentPage > 1 && pageSlots[currentPage - 1]) {
      pageSlots[currentPage - 1].scrollIntoView({ behavior: "auto", block: "start" });
      renderPageIntoSlot(currentPage, pageSlots[currentPage - 1], gen);
    } else if (pageSlots[0]) {
      renderPageIntoSlot(1, pageSlots[0], gen);
    }
  }

  function renderErrorCard(config) {
    const stage = document.getElementById("mrStage");
    if (!stage) return;
    stage.classList.remove("is-single-page");
    syncPageControls(1, 1);
    const code = currentOpts && currentOpts.courseCode ? currentOpts.courseCode : "";
    const unitNum = currentOpts ? parseUnitNumber(currentOpts.unit) : null;
    const guideUrl = code && unitNum ? getStudyGuideUrl(code, unitNum) : "";
    const showGuideBtn = guideUrl && currentOpts && !isSameResource(currentOpts.url, guideUrl);
    const encodedOriginal = currentOpts ? safeEncodeUrl(currentOpts.url) : "#";
    const isErr = config.variant === "error";

    stage.innerHTML =
      '<div class="reader-error-card' +
      (isErr ? " reader-error-card--err" : "") +
      '">' +
      "<h3>" +
      esc(config.heading || "Preview unavailable") +
      "</h3>" +
      '<p class="muted">' +
      esc(config.reason || "This document could not be displayed in the reader.") +
      "</p>" +
      '<div class="row-wrap">' +
      (showGuideBtn
        ? '<button type="button" id="mrErrOpenGuide" class="btn btn--sm btn--primary">Open Unit Study Guide PDF</button>'
        : "") +
      (code
        ? '<button type="button" id="mrErrOpenQuestions" class="btn btn--sm ' +
          (showGuideBtn ? "btn--secondary" : "btn--primary") +
          '">Open Practice Questions</button>'
        : "") +
      (config.allowRetry !== false
        ? '<button type="button" id="mrErrRetry" class="btn btn--sm btn--secondary">Retry</button>'
        : "") +
      (encodedOriginal && encodedOriginal !== "#"
        ? '<a class="btn btn--sm btn--secondary" href="' +
          esc(encodedOriginal) +
          '" target="_blank" rel="noopener">Open Original</a>'
        : "") +
      "</div>" +
      "</div>";

    const guideBtn = document.getElementById("mrErrOpenGuide");
    if (guideBtn) {
      guideBtn.addEventListener("click", function () {
        const shortName = getCourseShort(code, currentOpts && currentOpts.courseShort);
        openReader({
          url: guideUrl,
          title: shortName + " · Unit " + unitNum + " Study Guide",
          subtitle: shortName + " · " + code + " · Unit " + unitNum,
          courseCode: code,
          courseShort: shortName,
          unit: unitNum,
          showQuestions: true
        });
      });
    }
    const qBtn = document.getElementById("mrErrOpenQuestions");
    if (qBtn) {
      qBtn.addEventListener("click", function () {
        practiceOpen = true;
        syncQuestionsButtons();
        if (currentOpts && currentOpts.courseCode) loadAndRenderPractice(currentOpts.courseCode);
      });
    }
    const retryBtn = document.getElementById("mrErrRetry");
    if (retryBtn) {
      retryBtn.addEventListener("click", function () {
        if (currentOpts) openReader(Object.assign({}, currentOpts));
      });
    }
  }

  function precheckResource(encodedUrl, expectPdf) {
    if (location.protocol === "file:" || /^(blob|data):/i.test(encodedUrl)) {
      return Promise.resolve({ ok: true, contentType: expectPdf ? "application/pdf" : "" });
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return Promise.resolve({ ok: true, offlineBypass: true, contentType: expectPdf ? "application/pdf" : "" });
    }
    function evaluateResponse(resp) {
      if (!resp) {
        return { ok: false, status: 0, reason: "No response received from server." };
      }
      if (!resp.ok) {
        const isMaterialsPath = encodedUrl.indexOf("materials/") !== -1;
        let reason = "Server returned HTTP " + resp.status + " (" + (resp.statusText || "Unavailable") + ").";
        if (resp.status === 404 && isMaterialsPath) {
          reason =
            "File not found (HTTP 404). Try Retry or refresh the page; you can also open the built-in Unit Study Guide PDF or Practice Questions.";
        }
        return { ok: false, status: resp.status, reason: reason };
      }
      const ct = (resp.headers.get("content-type") || "").toLowerCase();
      if (expectPdf && ct.indexOf("text/html") !== -1) {
        return {
          ok: false,
          status: resp.status,
          reason:
            "Expected a PDF document, but the server returned an HTML page instead (likely a missing file fallback)."
        };
      }
      return { ok: true, status: resp.status, contentType: ct };
    }

    function checkCacheFallback(err) {
      if (typeof caches !== "undefined" && typeof caches.match === "function") {
        return caches
          .match(encodedUrl)
          .then(function (hit) {
            if (hit) return evaluateResponse(hit);
            return {
              ok: false,
              status: 0,
              reason: "Could not reach this file (" + (err && err.message ? err.message : "network error") + ")."
            };
          })
          .catch(function (cacheErr) {
            reportIssue("reader:cache-fallback", cacheErr);
            return {
              ok: false,
              status: 0,
              reason: "Could not reach this file (" + (err && err.message ? err.message : "network error") + ")."
            };
          });
      }
      return Promise.resolve({
        ok: false,
        status: 0,
        reason: "Could not reach this file (" + (err && err.message ? err.message : "network error") + ")."
      });
    }

    function tryRangeGet(targetUrl) {
      return fetch(targetUrl, {
        method: "GET",
        headers: { Range: "bytes=0-1023" },
        cache: "no-cache"
      }).then(evaluateResponse);
    }

    return fetch(encodedUrl, { method: "HEAD", cache: "no-cache" })
      .then(function (resp) {
        if (resp.status === 405 || resp.status === 501 || resp.status === 404) {
          return tryRangeGet(encodedUrl);
        }
        return evaluateResponse(resp);
      })
      .catch(function (headErr) {
        reportIssue("reader:precheck-head", headErr);
        return tryRangeGet(encodedUrl).catch(function (getErr) {
          reportIssue("reader:precheck", getErr);
          return checkCacheFallback(getErr);
        });
      });
  }

  function loadPracticeForReader(code) {
    if (!code) return Promise.resolve({ courseCode: "", short: "", units: [] });
    if (practiceCache.has(code)) return Promise.resolve(practiceCache.get(code));
    if (window.CS_DATA && typeof window.CS_DATA.loadPractice === "function") {
      return window.CS_DATA.loadPractice(code).then(function (data) {
        if (data && Array.isArray(data.units)) practiceCache.set(code, data);
        return data;
      });
    }
    const root = getRoot();
    const url = root + "data/practice/" + encodeURIComponent(code) + ".json";
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        const sortedUnits = (data && Array.isArray(data.units) ? data.units.slice() : []).sort(function (a, b) {
          return Number(a.unit) - Number(b.unit);
        });
        const norm = {
          courseCode: (data && data.courseCode) || code,
          short: (data && data.short) || getCourseShort(code, ""),
          units: sortedUnits
        };
        practiceCache.set(code, norm);
        return norm;
      })
      .catch(function (err) {
        reportIssue("reader:load-practice-fallback", err);
        return buildFallbackPracticeFromJson(code);
      });
  }

  function buildFallbackPracticeFromJson(code) {
    const root = getRoot();
    const getUnit = function () {
      if (window.CS_DATA && window.CS_DATA.units && window.CS_DATA.units[code]) {
        return Promise.resolve(window.CS_DATA.units[code]);
      }
      if (location.protocol === "file:") return Promise.resolve(null);
      return fetch(root + "data/units/" + encodeURIComponent(code) + ".json")
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .catch(function (e) {
          reportIssue("reader:fb-units", e);
          return null;
        });
    };
    const getMcq = function () {
      if (window.CS_DATA && window.CS_DATA.mcq && window.CS_DATA.mcq[code]) {
        return Promise.resolve(window.CS_DATA.mcq[code]);
      }
      if (location.protocol === "file:") return Promise.resolve(null);
      return fetch(root + "data/mcq/" + encodeURIComponent(code) + ".json")
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .catch(function (e) {
          reportIssue("reader:fb-mcq", e);
          return null;
        });
    };
    return Promise.all([getUnit(), getMcq()]).then(function (pair) {
      const uData = pair[0];
      const mData = pair[1];
      const unitMap = new Map();
      if (uData && Array.isArray(uData.units)) {
        uData.units.forEach(function (u) {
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
      if (mData && Array.isArray(mData.questions)) {
        mData.questions.forEach(function (m, idx) {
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
      const out = { courseCode: code, short: getCourseShort(code, ""), units: units, isFallback: true };
      practiceCache.set(code, out);
      return out;
    });
  }

  function loadAndRenderPractice(code) {
    const header = document.getElementById("mrPracticeHeader");
    const body = document.getElementById("mrPracticeBody");
    if (!header || !body) return;
    if (!code) {
      header.innerHTML = "";
      body.innerHTML = "";
      return;
    }
    if (practiceData && practiceData.courseCode === code) {
      renderPracticePane();
      return;
    }
    if (practiceLoading) return;
    practiceLoading = true;
    header.innerHTML = '<div class="reader-practice-top"><strong>Practice Questions</strong></div>';
    body.innerHTML = '<p class="muted" style="font-size:0.875rem">Loading practice set...</p>';
    const gen = openGeneration;
    loadPracticeForReader(code)
      .then(function (data) {
        practiceLoading = false;
        if (gen !== openGeneration || !currentOpts || currentOpts.courseCode !== code) return;
        practiceData = data;
        if (data && Array.isArray(data.units) && data.units.length > 0) {
          const requestedUnit = parseUnitNumber(currentOpts.unit);
          const hasRequested =
            requestedUnit &&
            data.units.some(function (u) {
              return Number(u.unit) === requestedUnit;
            });
          practiceActiveUnit = hasRequested ? requestedUnit : Number(data.units[0].unit);
        }
        syncQuestionsButtons();
        renderPracticePane();
      })
      .catch(function (err) {
        practiceLoading = false;
        reportIssue("reader:practice-render", err);
        body.innerHTML = '<p class="muted">Could not load practice questions for this subject.</p>';
      });
  }

  function renderPracticePane() {
    const header = document.getElementById("mrPracticeHeader");
    const body = document.getElementById("mrPracticeBody");
    if (!header || !body || !practiceData) return;

    const units = (practiceData.units || []).slice().sort(function (a, b) {
      return Number(a.unit) - Number(b.unit);
    });
    const activeUnitObj =
      units.find(function (u) {
        return Number(u.unit) === Number(practiceActiveUnit);
      }) || units[0];
    if (!activeUnitObj) {
      header.innerHTML = '<div class="reader-practice-top"><strong>Practice Questions</strong></div>';
      body.innerHTML = '<p class="muted">No practice questions found for this subject yet.</p>';
      return;
    }
    practiceActiveUnit = Number(activeUnitObj.unit);
    const allQs = Array.isArray(activeUnitObj.questions) ? activeUnitObj.questions : [];
    const doneCount = allQs.filter(function (q) {
      return isQuestionDone(q.id);
    }).length;
    const hasApplied = allQs.some(function (q) {
      return String(q.type || "").toLowerCase() === "applied";
    });
    const unitPrefix = isLabCourse(practiceData.courseCode) ? "M" : "U";
    const shortName = getCourseShort(practiceData.courseCode, currentOpts && currentOpts.courseShort);

    const filterDefs = [
      { key: "all", label: "All (" + allQs.length + ")" },
      { key: "mcq", label: "MCQ" },
      { key: "short", label: "Short" },
      { key: "numerical", label: "Numerical" }
    ];
    if (hasApplied) filterDefs.push({ key: "applied", label: "Applied" });
    if (
      practiceTypeFilter !== "all" &&
      !filterDefs.some(function (f) {
        return f.key === practiceTypeFilter;
      })
    ) {
      practiceTypeFilter = "all";
    }

    header.innerHTML =
      '<div class="reader-practice-top">' +
      '<div class="row-wrap" style="gap:6px">' +
      '<span class="subject-short">' +
      esc(shortName) +
      "</span>" +
      '<strong style="font-size:0.9375rem">Practice Questions</strong>' +
      "</div>" +
      '<div class="row-wrap" style="gap:6px">' +
      '<span class="mono muted" style="font-size:0.78125rem">' +
      doneCount +
      " / " +
      allQs.length +
      " checked</span>" +
      '<button type="button" id="mrClosePracticeBtn" class="btn btn--sm btn--secondary" style="padding:0 10px" aria-label="Hide questions pane">Hide</button>' +
      "</div>" +
      "</div>" +
      '<div class="reader-practice-pills" role="tablist" aria-label="Select unit">' +
      units
        .map(function (u) {
          const uNum = Number(u.unit);
          const active = uNum === practiceActiveUnit;
          return (
            '<button type="button" class="reader-pill-btn' +
            (active ? " is-active" : "") +
            '" data-mr-unit="' +
            uNum +
            '" aria-pressed="' +
            (active ? "true" : "false") +
            '">' +
            unitPrefix +
            uNum +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="reader-practice-pills" aria-label="Filter question type">' +
      filterDefs
        .map(function (f) {
          const active = practiceTypeFilter === f.key;
          return (
            '<button type="button" class="reader-pill-btn' +
            (active ? " is-active" : "") +
            '" data-mr-filter="' +
            f.key +
            '" aria-pressed="' +
            (active ? "true" : "false") +
            '">' +
            esc(f.label) +
            "</button>"
          );
        })
        .join("") +
      "</div>";

    const filtered = allQs.filter(function (q) {
      if (practiceTypeFilter === "all") return true;
      return String(q.type || "").toLowerCase() === practiceTypeFilter;
    });

    if (filtered.length === 0) {
      body.innerHTML = '<p class="muted" style="font-size:0.875rem">No questions match this filter.</p>';
    } else {
      const letters = ["A", "B", "C", "D"];
      body.innerHTML = filtered
        .map(function (q, idx) {
          const qType = String(q.type || "short").toUpperCase();
          const done = isQuestionDone(q.id);
          const picked = mcqSelections.has(q.id) ? mcqSelections.get(q.id) : null;
          const isMcq = String(q.type || "").toLowerCase() === "mcq" && Array.isArray(q.options);
          const correctIdx = typeof q.answer === "number" ? q.answer : 0;

          const mcqHtml = isMcq
            ? '<div class="reader-mcq-list">' +
              q.options
                .map(function (opt, oi) {
                  let cls = "reader-mcq-opt";
                  if (picked !== null) {
                    if (oi === correctIdx) cls += " is-correct";
                    else if (oi === picked && oi !== correctIdx) cls += " is-wrong";
                  }
                  return (
                    '<button type="button" class="' +
                    cls +
                    '" data-mr-mcq-q="' +
                    esc(q.id) +
                    '" data-mr-mcq-i="' +
                    oi +
                    '">' +
                    '<span class="mono" style="font-weight:700">' +
                    (letters[oi] || oi + 1) +
                    ".</span>" +
                    "<span>" +
                    fmtMath(opt) +
                    "</span>" +
                    "</button>"
                  );
                })
                .join("") +
              "</div>"
            : "";

          const hintHtml = q.hint
            ? '<details class="reader-disclosure"><summary>Hint</summary><div class="reader-disclosure-body">' +
              fmtMath(q.hint) +
              "</div></details>"
            : "";

          const openAnswer = isMcq && picked !== null ? " open" : "";
          const ansText = q.answerText ? "<div><strong>Answer:</strong> " + fmtMath(q.answerText) + "</div>" : "";
          const expText = q.explanation ? '<div class="muted">' + fmtMath(q.explanation) + "</div>" : "";
          const revealHtml =
            ansText || expText
              ? '<details class="reader-disclosure"' +
                openAnswer +
                "><summary>Reveal Answer / Explanation</summary>" +
                '<div class="reader-disclosure-body">' +
                ansText +
                expText +
                "</div></details>"
              : "";

          return (
            '<article class="reader-practice-card' +
            (done ? " is-done" : "") +
            '" data-mr-card="' +
            esc(q.id) +
            '">' +
            '<div class="reader-practice-meta">' +
            '<div class="row-wrap" style="gap:6px">' +
            '<span class="badge badge--neutral">' +
            esc(qType) +
            "</span>" +
            (q.difficulty ? '<span class="badge badge--accent">' + esc(q.difficulty) + "</span>" : "") +
            "</div>" +
            '<span class="mono muted" style="font-size:0.75rem">Q' +
            (idx + 1) +
            "</span>" +
            "</div>" +
            '<div class="reader-practice-q">' +
            fmtMath(q.question) +
            "</div>" +
            mcqHtml +
            hintHtml +
            revealHtml +
            '<div class="reader-practice-foot">' +
            '<span class="muted" style="font-size:0.75rem">' +
            esc(q.topic || "") +
            "</span>" +
            '<button type="button" class="btn btn--sm ' +
            (done ? "btn--primary" : "btn--secondary") +
            '" data-mr-done="' +
            esc(q.id) +
            '" aria-pressed="' +
            (done ? "true" : "false") +
            '">' +
            (done ? "Done" : "Mark Done") +
            "</button>" +
            "</div>" +
            "</article>"
          );
        })
        .join("");
    }

    const closeBtn = document.getElementById("mrClosePracticeBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        practiceOpen = false;
        syncQuestionsButtons();
      });
    }
    header.querySelectorAll("[data-mr-unit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        practiceActiveUnit = Number(btn.getAttribute("data-mr-unit") || "1");
        syncQuestionsButtons();
        renderPracticePane();
        body.scrollTop = 0;
      });
    });
    header.querySelectorAll("[data-mr-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        practiceTypeFilter = btn.getAttribute("data-mr-filter") || "all";
        renderPracticePane();
        body.scrollTop = 0;
      });
    });
    body.querySelectorAll("[data-mr-mcq-q]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const qid = btn.getAttribute("data-mr-mcq-q") || "";
        const idx = Number(btn.getAttribute("data-mr-mcq-i") || "0");
        mcqSelections.set(qid, idx);
        const scrollTop = body.scrollTop;
        renderPracticePane();
        body.scrollTop = scrollTop;
      });
    });
    body.querySelectorAll("[data-mr-done]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const qid = btn.getAttribute("data-mr-done") || "";
        toggleQuestionDone(qid);
        const scrollTop = body.scrollTop;
        renderPracticePane();
        body.scrollTop = scrollTop;
      });
    });
    syncQuestionsButtons();
  }

  function toggleQuestionsPane(forceState) {
    if (!currentOpts || !currentOpts.courseCode) return;
    practiceOpen = typeof forceState === "boolean" ? forceState : !practiceOpen;
    syncQuestionsButtons();
    if (practiceOpen) {
      loadAndRenderPractice(currentOpts.courseCode);
    }
  }

  function closeReaderInternal() {
    openGeneration++;
    cleanupDocumentResources();
    if (!modalEl) return;
    modalEl.classList.remove("open");
    document.body.style.overflow = "";
    const stage = document.getElementById("mrStage");
    if (stage) stage.innerHTML = "";
    currentOpts = null;
    practiceData = null;
    practiceLoading = false;
    practiceOpen = false;
    if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
      document.exitFullscreen().catch(function (err) {
        reportIssue("reader:close-fullscreen", err);
      });
    }
  }

  function closeReader() {
    const wasPushed = historyPushed;
    historyPushed = false;
    closeReaderInternal();
    if (wasPushed && history.state && history.state.csReaderModal) {
      history.back();
    }
  }

  function openReader(opts) {
    if (!opts || !opts.url) return;
    ensureModal();
    openGeneration++;
    const gen = openGeneration;
    cleanupDocumentResources();

    const courseCode = opts.courseCode || opts.course || "";
    const courseShort = getCourseShort(courseCode, opts.courseShort);
    const parsedUnit = parseUnitNumber(opts.unit);
    currentOpts = Object.assign({}, opts, {
      courseCode: courseCode,
      courseShort: courseShort,
      unit: parsedUnit
    });
    currentZoom = 1.0;
    currentPage = 1;
    viewMode = "scroll";
    currentUnitRatio = 1.414;
    mcqSelections.clear();
    practiceTypeFilter = "all";
    practiceActiveUnit = parsedUnit || 1;

    if (!practiceData || practiceData.courseCode !== courseCode) {
      practiceData = null;
      practiceLoading = false;
    }

    const isDesktop = window.innerWidth >= 1024;
    if (courseCode) {
      if (opts.showQuestions === false) practiceOpen = false;
      else if (isDesktop) practiceOpen = true;
      else practiceOpen = false;
    } else {
      practiceOpen = false;
    }

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    filterMode = isDark ? "night" : "normal";

    document.getElementById("mrTitle").textContent = opts.title || "Document";
    const subEl = document.getElementById("mrSubtitle");
    const subtitleParts = [];
    if (opts.subtitle) {
      subtitleParts.push(opts.subtitle);
    } else {
      if (courseShort && courseCode) subtitleParts.push(courseShort + " · " + courseCode);
      else if (courseCode) subtitleParts.push(courseCode);
      if (parsedUnit) subtitleParts.push((isLabCourse(courseCode) ? "Module " : "Unit ") + parsedUnit);
    }
    if (subtitleParts.length > 0) {
      subEl.textContent = subtitleParts.join(" · ");
      subEl.hidden = false;
    } else {
      subEl.textContent = "";
      subEl.hidden = true;
    }

    const encodedUrl = safeEncodeUrl(opts.url);
    const encodedDl = safeEncodeUrl(opts.downloadUrl || opts.url);
    const dlLink = /** @type {HTMLAnchorElement} */ (document.getElementById("mrDownloadLink"));
    dlLink.href = encodedDl;
    dlLink.setAttribute("download", opts.fileName || "document.pdf");
    const extLink = /** @type {HTMLAnchorElement} */ (document.getElementById("mrExternalLink"));
    extLink.href = encodedUrl;

    const readBtn = document.getElementById("mrReadToggle");
    if (opts.matId && window.CS) {
      readBtn.hidden = false;
      syncReadButton(window.CS.isMaterialRead(opts.matId));
    } else {
      readBtn.hidden = true;
    }

    applyFilterMode();
    syncModeButton();
    syncZoomReadout();
    syncPageControls(1, 1);
    syncQuestionsButtons();

    const stage = document.getElementById("mrStage");
    stage.classList.remove("is-single-page");
    stage.innerHTML = '<div class="reader-error-card"><p class="muted">Loading document preview...</p></div>';

    modalEl.classList.add("open");
    document.body.style.overflow = "hidden";
    if (!historyPushed && location.protocol !== "file:") {
      try {
        history.pushState({ csReaderModal: true }, "");
        historyPushed = true;
      } catch (e) {
        reportIssue("reader:history-state", e);
      }
    }

    if (courseCode && practiceOpen) {
      loadAndRenderPractice(courseCode);
    } else if (courseCode) {
      loadPracticeForReader(courseCode).then(function (data) {
        if (gen !== openGeneration || !currentOpts || currentOpts.courseCode !== courseCode) return;
        practiceData = data;
        syncQuestionsButtons();
      });
    }

    const cleanPath = encodedUrl.split("?")[0].split("#")[0];
    const isImg = /\.(jpe?g|png|webp|gif|svg)$/i.test(cleanPath);
    const isText = /\.(txt|md|csv|c|h|py|json)$/i.test(cleanPath);
    const isOfficeOrCad = /\.(docx?|pptx?|xlsx?|dwg)$/i.test(cleanPath);

    if (isOfficeOrCad) {
      renderErrorCard({
        variant: "info",
        heading: "Preview not supported for this file format",
        reason:
          "Browser inline rendering is unavailable for Office/CAD files (.doc, .docx, .ppt, .pptx, .xls, .dwg). Download the file, open the built-in Unit Study Guide PDF, or study Practice Questions right beside it.",
        allowRetry: false
      });
      return;
    }

    if (isImg) {
      precheckResource(encodedUrl, false).then(function (check) {
        if (gen !== openGeneration) return;
        if (!check.ok) {
          renderErrorCard({
            variant: "error",
            heading: "Image unavailable",
            reason: check.reason
          });
          return;
        }
        stage.innerHTML = "";
        const img = document.createElement("img");
        img.src = encodedUrl;
        img.alt = opts.title || "Study image";
        img.onerror = function () {
          if (gen !== openGeneration) return;
          renderErrorCard({
            variant: "error",
            heading: "Image failed to load",
            reason: "The image file could not be decoded or reached."
          });
        };
        stage.appendChild(img);
      });
      return;
    }

    if (isText) {
      precheckResource(encodedUrl, false).then(function (check) {
        if (gen !== openGeneration) return;
        if (!check.ok) {
          renderErrorCard({
            variant: "error",
            heading: "Text file unavailable",
            reason: check.reason
          });
          return;
        }
        fetch(encodedUrl)
          .then(function (r) {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.text();
          })
          .then(function (txt) {
            if (gen !== openGeneration) return;
            const pre = document.createElement("pre");
            pre.className = "reader-text-preview";
            pre.textContent = txt;
            stage.innerHTML = "";
            stage.appendChild(pre);
          })
          .catch(function (err) {
            if (gen !== openGeneration) return;
            reportIssue("reader:text-load", err);
            renderErrorCard({
              variant: "error",
              heading: "Could not read text file",
              reason: err && err.message ? err.message : "Failed to load text preview."
            });
          });
      });
      return;
    }

    precheckResource(encodedUrl, true).then(function (check) {
      if (gen !== openGeneration) return;
      if (!check.ok) {
        renderErrorCard({
          variant: "error",
          heading: check.status === 404 ? "PDF not available here" : "Could not open PDF",
          reason: check.reason
        });
        return;
      }

      loadPdfJs()
        .then(function (pdfjs) {
          if (gen !== openGeneration) return null;
          const task = pdfjs.getDocument({
            url: encodedUrl,
            disableAutoFetch: false,
            disableStream: false
          });
          currentLoadingTask = task;
          return task.promise;
        })
        .then(function (doc) {
          if (!doc) return;
          if (gen !== openGeneration) {
            if (typeof doc.destroy === "function") {
              doc.destroy().catch(function (e) {
                reportIssue("reader:destroy-stale-doc", e);
              });
            }
            return;
          }
          currentLoadingTask = null;
          currentPdfDoc = doc;
          return doc.getPage(1).then(function (p1) {
            if (gen !== openGeneration) return;
            const vp1 = p1.getViewport({ scale: 1 });
            basePageWidth = Math.max(1, vp1.width);
            currentUnitRatio = vp1.height / basePageWidth;
            buildPdfStage();
          });
        })
        .catch(function (err) {
          if (gen !== openGeneration) return;
          reportIssue("reader:pdf-load", err);
          const msg =
            err && err.message
              ? "PDF viewer could not load this file: " + err.message
              : "PDF viewer could not render this file.";
          renderErrorCard({
            variant: "error",
            heading: "Unable to render PDF",
            reason: msg
          });
        });
    });
  }

  function getSavedCourseMap() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_COURSES_KEY) || "{}") || {};
    } catch (e) {
      reportIssue("reader:get-offline-map", e);
      return {};
    }
  }

  function saveCourseMap(map) {
    try {
      localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(map));
    } catch (e) {
      reportIssue("storage:offline-packs", e);
      if (window.CS && window.CS.showStorageWarning) {
        window.CS.showStorageWarning("Could not update offline pack index in browser storage.");
      }
    }
  }

  function getCourseAssetUrls(code) {
    const root = getRoot();
    const urls = [
      root + "pages/" + code + ".html",
      root + "data/units/" + code + ".json",
      root + "data/mcq/" + code + ".json",
      root + "data/revision/" + code + ".json",
      root + "data/practice/" + code + ".json"
    ];
    const d = window.CS_DATA;
    const pairMap = {
      "26PYC01": "26PYC02",
      "26PYC02": "26PYC01",
      "26CSC01": "26CSC02",
      "26CSC02": "26CSC01",
      "26EGC01": "26EGC02",
      "26EGC02": "26EGC01",
      "26ECC40": "26ECC41",
      "26ECC41": "26ECC40"
    };
    const mats = d && d.materials && d.materials.materials ? d.materials.materials : [];
    mats.forEach(function (m) {
      if (m.course === code || (pairMap[code] && m.course === pairMap[code])) {
        if (m.previewFile) urls.push(root + m.previewFile);
        if (m.file && m.file !== m.previewFile) urls.push(root + m.file);
      }
    });
    return Array.from(new Set(urls));
  }

  function saveCoursePack(code, onProgress) {
    if (typeof caches === "undefined") {
      return Promise.reject(new Error("Cache Storage unavailable in this context"));
    }
    const urls = getCourseAssetUrls(code);
    let done = 0;
    let totalBytes = 0;
    return caches.open(OFFLINE_CACHE).then(function (cache) {
      function next(i) {
        if (i >= urls.length) {
          const map = getSavedCourseMap();
          map[code] = { files: done, bytes: totalBytes, savedAt: new Date().toISOString() };
          saveCourseMap(map);
          return map[code];
        }
        return fetch(urls[i])
          .then(function (resp) {
            if (resp && resp.ok) {
              const len = Number(resp.headers.get("content-length") || "0");
              totalBytes += len;
              return cache.put(urls[i], resp.clone()).then(function () {
                done++;
              });
            }
            return null;
          })
          .catch(function (err) {
            reportIssue("offline:cache-asset", err);
            return null;
          })
          .then(function () {
            if (typeof onProgress === "function") {
              onProgress({ done: done, total: urls.length, bytes: totalBytes });
            }
            return next(i + 1);
          });
      }
      return next(0);
    });
  }

  function isCourseSaved(code) {
    const map = getSavedCourseMap();
    return map[code] || null;
  }

  function clearOfflinePacks() {
    saveCourseMap({});
    if (typeof caches === "undefined") return Promise.resolve(false);
    return caches.delete(OFFLINE_CACHE);
  }

  function getOfflineSummary() {
    const map = getSavedCourseMap();
    const codes = Object.keys(map);
    let files = 0;
    let bytes = 0;
    codes.forEach(function (c) {
      files += map[c].files || 0;
      bytes += map[c].bytes || 0;
    });
    return { courses: codes, files: files, bytes: bytes };
  }

  window.CS_READER = {
    open: openReader,
    close: closeReader,
    toggleQuestions: toggleQuestionsPane
  };

  window.CS_OFFLINE = {
    saveCoursePack: saveCoursePack,
    isCourseSaved: isCourseSaved,
    clearOfflinePacks: clearOfflinePacks,
    getOfflineSummary: getOfflineSummary
  };
})();
