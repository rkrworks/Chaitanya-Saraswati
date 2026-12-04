(function () {
  const OFFLINE_CACHE = "cs-offline-materials-v1";
  const SAVED_COURSES_KEY = "cs_offline_courses_v1";
  let pdfjsPromise = null;
  let modalEl = null;
  let currentPdfDoc = null;
  let currentZoom = 1.0;
  let currentPage = 1;
  let currentOpts = null;
  let nightInvert = false;
  let historyPushed = false;

  function loadPdfJs() {
    if (pdfjsPromise) return pdfjsPromise;
    if (location.protocol === "file:") {
      return Promise.reject(new Error("Module worker unavailable over file protocol"));
    }
    const root = window.CS ? window.CS.getRootPrefix() : "";
    const libUrl = new URL(root + "assets/vendor/pdfjs/pdf.min.mjs", location.href).href;
    const workerUrl = new URL(root + "assets/vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
    pdfjsPromise = import(libUrl).then(function (mod) {
      if (mod && mod.GlobalWorkerOptions) {
        mod.GlobalWorkerOptions.workerSrc = workerUrl;
      }
      return mod;
    });
    return pdfjsPromise;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement("div");
    modalEl.id = "csMobileReaderModal";
    modalEl.className = "reader-backdrop no-print";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-label", "Document Reader");
    modalEl.innerHTML =
      '<div class="reader-topbar">' +
      '<button type="button" id="mrCloseBtn" class="btn btn--sm btn--secondary" aria-label="Close reader">Back</button>' +
      '<div id="mrTitle" class="reader-title">Document</div>' +
      '<div class="row-wrap" style="flex-shrink:0">' +
      '<button type="button" id="mrReadToggle" class="btn btn--sm btn--secondary" hidden>Mark Read</button>' +
      '<a id="mrDownloadLink" class="btn btn--sm btn--primary" href="#" download>Save</a>' +
      "</div>" +
      "</div>" +
      '<div id="mrStage" class="reader-stage"></div>' +
      '<div class="reader-toolbar">' +
      '<div class="row-wrap" style="flex-shrink:0">' +
      '<button type="button" id="mrPrevPage" class="btn btn--sm btn--secondary">Prev</button>' +
      '<span id="mrPageLabel" class="mono muted" style="font-size:0.875rem;padding:0 4px">Page 1 / 1</span>' +
      '<button type="button" id="mrNextPage" class="btn btn--sm btn--secondary">Next</button>' +
      "</div>" +
      '<div class="row-wrap" style="flex-shrink:0">' +
      '<button type="button" id="mrZoomOut" class="btn btn--sm btn--secondary" aria-label="Zoom out">-</button>' +
      '<button type="button" id="mrZoomFit" class="btn btn--sm btn--secondary">Fit</button>' +
      '<button type="button" id="mrZoomIn" class="btn btn--sm btn--secondary" aria-label="Zoom in">+</button>' +
      '<button type="button" id="mrNightBtn" class="btn btn--sm btn--secondary" aria-pressed="false">Night</button>' +
      '<a id="mrExternalLink" class="btn btn--sm btn--secondary" href="#" target="_blank" rel="noopener">Native PDF</a>' +
      "</div>" +
      "</div>";
    document.body.appendChild(modalEl);

    document.getElementById("mrCloseBtn").addEventListener("click", closeReader);
    document.getElementById("mrPrevPage").addEventListener("click", function () {
      if (currentPdfDoc && currentPage > 1) {
        currentPage--;
        renderPdfPage(currentPage);
      }
    });
    document.getElementById("mrNextPage").addEventListener("click", function () {
      if (currentPdfDoc && currentPage < currentPdfDoc.numPages) {
        currentPage++;
        renderPdfPage(currentPage);
      }
    });
    document.getElementById("mrZoomOut").addEventListener("click", function () {
      currentZoom = Math.max(0.6, +(currentZoom - 0.25).toFixed(2));
      if (currentPdfDoc) renderPdfPage(currentPage);
    });
    document.getElementById("mrZoomFit").addEventListener("click", function () {
      currentZoom = 1.0;
      if (currentPdfDoc) renderPdfPage(currentPage);
    });
    document.getElementById("mrZoomIn").addEventListener("click", function () {
      currentZoom = Math.min(2.6, +(currentZoom + 0.25).toFixed(2));
      if (currentPdfDoc) renderPdfPage(currentPage);
    });
    document.getElementById("mrNightBtn").addEventListener("click", function () {
      nightInvert = !nightInvert;
      const btn = document.getElementById("mrNightBtn");
      const stage = document.getElementById("mrStage");
      btn.setAttribute("aria-pressed", nightInvert ? "true" : "false");
      btn.className = "btn btn--sm " + (nightInvert ? "btn--primary" : "btn--secondary");
      if (stage) stage.classList.toggle("night-invert", nightInvert);
    });
    document.getElementById("mrReadToggle").addEventListener("click", function () {
      if (!currentOpts || !currentOpts.matId || !window.CS) return;
      const nowRead = window.CS.toggleMaterialRead(currentOpts.matId);
      syncReadButton(nowRead);
      window.dispatchEvent(new CustomEvent("cs:material-read-changed"));
    });

    window.addEventListener("popstate", function () {
      if (modalEl && modalEl.classList.contains("open")) {
        historyPushed = false;
        closeReaderInternal();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modalEl && modalEl.classList.contains("open")) {
        closeReader();
      }
    });
    return modalEl;
  }

  function syncReadButton(isRead) {
    const readBtn = document.getElementById("mrReadToggle");
    if (!readBtn) return;
    readBtn.textContent = isRead ? "Read" : "Mark Read";
    readBtn.className = "btn btn--sm " + (isRead ? "btn--primary" : "btn--secondary");
    readBtn.setAttribute("aria-pressed", isRead ? "true" : "false");
  }

  function closeReaderInternal() {
    if (!modalEl) return;
    modalEl.classList.remove("open");
    document.body.style.overflow = "";
    const stage = document.getElementById("mrStage");
    if (stage) stage.innerHTML = "";
    currentPdfDoc = null;
    currentOpts = null;
  }

  function closeReader() {
    const wasPushed = historyPushed;
    historyPushed = false;
    closeReaderInternal();
    if (wasPushed && history.state && history.state.csReaderModal) {
      history.back();
    }
  }

  function renderPdfPage(pageNum) {
    if (!currentPdfDoc) return;
    const stage = document.getElementById("mrStage");
    const lbl = document.getElementById("mrPageLabel");
    if (!stage || !lbl) return;
    lbl.textContent = "Page " + pageNum + " / " + currentPdfDoc.numPages;
    /** @type {HTMLButtonElement} */ (document.getElementById("mrPrevPage")).disabled = pageNum <= 1;
    /** @type {HTMLButtonElement} */ (document.getElementById("mrNextPage")).disabled =
      pageNum >= currentPdfDoc.numPages;

    currentPdfDoc
      .getPage(pageNum)
      .then(function (page) {
        const baseVp = page.getViewport({ scale: 1 });
        const availW = Math.max(280, Math.min(920, (stage.clientWidth || window.innerWidth) - 24));
        const fitScale = availW / baseVp.width;
        const dpr = Math.min(2.5, window.devicePixelRatio || 1);
        const vp = page.getViewport({ scale: fitScale * currentZoom * dpr });
        const cssW = Math.round(availW * currentZoom);
        const cssH = Math.round((vp.height / vp.width) * cssW);
        stage.innerHTML = "";
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = cssW + "px";
        canvas.style.height = cssH + "px";
        stage.appendChild(canvas);
        const ctx = canvas.getContext("2d");
        page.render({ canvasContext: ctx, viewport: vp });
      })
      .catch(function () {
        renderIframeFallback();
      });
  }

  function renderIframeFallback() {
    if (!currentOpts) return;
    const stage = document.getElementById("mrStage");
    if (!stage) return;
    const lbl = document.getElementById("mrPageLabel");
    if (lbl) lbl.textContent = "Native Frame";
    /** @type {HTMLButtonElement} */ (document.getElementById("mrPrevPage")).disabled = true;
    /** @type {HTMLButtonElement} */ (document.getElementById("mrNextPage")).disabled = true;
    stage.innerHTML =
      '<iframe class="pyq-frame" style="flex:1;width:100%;height:100%;min-height:420px;border:none" title="' +
      (window.CS ? window.CS.escapeHtml(currentOpts.title) : "Document") +
      '" src="' +
      encodeURI(currentOpts.url) +
      '"></iframe>';
  }

  function openReader(opts) {
    if (!opts || !opts.url) return;
    ensureModal();
    currentOpts = opts;
    currentPdfDoc = null;
    currentZoom = 1.0;
    currentPage = 1;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    nightInvert = isDark;

    document.getElementById("mrTitle").textContent = opts.title || "Document";
    const dlLink = /** @type {HTMLAnchorElement} */ (document.getElementById("mrDownloadLink"));
    dlLink.href = opts.downloadUrl || opts.url;
    dlLink.setAttribute("download", opts.fileName || "document.pdf");
    const extLink = /** @type {HTMLAnchorElement} */ (document.getElementById("mrExternalLink"));
    extLink.href = opts.url;

    const readBtn = document.getElementById("mrReadToggle");
    if (opts.matId && window.CS) {
      readBtn.hidden = false;
      syncReadButton(window.CS.isMaterialRead(opts.matId));
    } else {
      readBtn.hidden = true;
    }

    const nightBtn = document.getElementById("mrNightBtn");
    nightBtn.setAttribute("aria-pressed", nightInvert ? "true" : "false");
    nightBtn.className = "btn btn--sm " + (nightInvert ? "btn--primary" : "btn--secondary");

    const stage = document.getElementById("mrStage");
    stage.classList.toggle("night-invert", nightInvert);
    stage.innerHTML = '<div class="card"><p class="muted">Loading document preview...</p></div>';

    modalEl.classList.add("open");
    document.body.style.overflow = "hidden";
    if (!historyPushed && location.protocol !== "file:") {
      try {
        history.pushState({ csReaderModal: true }, "");
        historyPushed = true;
      } catch (e) {
        if (window.CS && window.CS.reportError) window.CS.reportError("reader:history-state", e);
      }
    }

    const isImg = /\.(jpe?g|png|webp)$/i.test(opts.url);
    if (isImg) {
      document.getElementById("mrPageLabel").textContent = "Image 1 / 1";
      /** @type {HTMLButtonElement} */ (document.getElementById("mrPrevPage")).disabled = true;
      /** @type {HTMLButtonElement} */ (document.getElementById("mrNextPage")).disabled = true;
      stage.innerHTML = "";
      const img = document.createElement("img");
      img.src = opts.url;
      img.alt = opts.title || "Study image";
      stage.appendChild(img);
      return;
    }

    loadPdfJs()
      .then(function (pdfjs) {
        const task = pdfjs.getDocument(opts.url);
        return task.promise;
      })
      .then(function (doc) {
        if (!currentOpts || currentOpts.url !== opts.url) return;
        currentPdfDoc = doc;
        renderPdfPage(1);
      })
      .catch(function () {
        renderIframeFallback();
      });
  }

  function getSavedCourseMap() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_COURSES_KEY) || "{}") || {};
    } catch {
      return {};
    }
  }

  function saveCourseMap(map) {
    try {
      localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify(map));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:offline-packs", e);
      if (window.CS && window.CS.showStorageWarning)
        window.CS.showStorageWarning("Could not update offline pack index in browser storage.");
    }
  }

  function getCourseAssetUrls(code) {
    const root = window.CS ? window.CS.getRootPrefix() : "";
    const urls = [
      root + "pages/" + code + ".html",
      root + "data/units/" + code + ".json",
      root + "data/mcq/" + code + ".json",
      root + "data/revision/" + code + ".json"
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
          .catch(function () {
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
    close: closeReader
  };

  window.CS_OFFLINE = {
    saveCoursePack: saveCoursePack,
    isCourseSaved: isCourseSaved,
    clearOfflinePacks: clearOfflinePacks,
    getOfflineSummary: getOfflineSummary
  };
})();
