(function () {
  "use strict";

  const STORAGE_KEY = "cs_egc01_flashcards_v1";

  function loadLocalStatus() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) || {};
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:read-egc-flashcards", e);
    }
    const prog = window.CS && window.CS.getProgress ? window.CS.getProgress() : null;
    const out = {};
    if (prog && prog.flashcards) {
      Object.keys(prog.flashcards).forEach(function (id) {
        if (id.indexOf("egc-u") === 0 && prog.flashcards[id] && prog.flashcards[id].box >= 4) {
          out[id] = "mastered";
        }
      });
    }
    return out;
  }

  function saveStatusMap(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:save-egc-flashcards", e);
      if (window.CS && window.CS.showStorageWarning)
        window.CS.showStorageWarning("Could not save Communicative English flashcard mastery to browser storage.");
    }
  }

  function syncCardToProgress(cardId, state) {
    if (!window.CS || !window.CS.getProgress || !window.CS.saveProgress) return;
    const prog = window.CS.getProgress();
    if (!prog.flashcards) prog.flashcards = {};
    if (state === "mastered") {
      prog.flashcards[cardId] = { box: 5, due: Date.now() + 240 * 3600000, status: "mastered" };
    } else if (state === "review") {
      prog.flashcards[cardId] = { box: 1, due: Date.now() + 60000, status: "review" };
    } else {
      delete prog.flashcards[cardId];
    }
    window.CS.saveProgress(prog);
  }

  function shuffleCopy(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function render(host) {
    const deck = Array.isArray(window.CS_FLASHCARDS_26EGC01) ? window.CS_FLASHCARDS_26EGC01 : [];
    if (!host || !deck.length) return;
    const esc = window.CS
      ? window.CS.escapeHtml
      : function (s) {
          return String(s || "");
        };

    let statusMap = loadLocalStatus();
    let unitFilter = "all";
    let isShuffled = false;
    let currentOrder = deck.slice();
    let index = 0;
    let flipped = false;
    let keyWired = false;

    function filteredDeck() {
      return currentOrder.filter(function (c) {
        return unitFilter === "all" || String(c.unit) === unitFilter;
      });
    }

    function applyFilter(nextUnit) {
      unitFilter = nextUnit;
      index = 0;
      flipped = false;
      draw();
    }

    function draw() {
      const pool = filteredDeck();
      if (index >= pool.length) index = 0;
      if (index < 0) index = Math.max(0, pool.length - 1);
      const card = pool[index];

      const totalCount = deck.length;
      const masteredTotal = deck.filter(function (c) {
        return statusMap[c.id] === "mastered";
      }).length;
      const pctMastered = totalCount ? Math.round((masteredTotal / totalCount) * 100) : 0;

      const u3Count = deck.filter(function (c) {
        return c.unit === 3;
      }).length;
      const u4Count = deck.filter(function (c) {
        return c.unit === 4;
      }).length;
      const u5Count = deck.filter(function (c) {
        return c.unit === 5;
      }).length;

      const cardState = card ? statusMap[card.id] || "new" : "new";
      const stateBadgeClass =
        cardState === "mastered" ? "badge--ok" : cardState === "review" ? "badge--warn" : "badge--neutral";
      const stateLabel = cardState === "mastered" ? "Mastered" : cardState === "review" ? "Review Again" : "Not Rated";

      host.innerHTML =
        '<div class="stack-lg">' +
        '<div class="card">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
        "<div>" +
        '<div class="eyebrow" style="margin-bottom:2px">26EGC01 · Interactive Study Deck</div>' +
        "<h2>Units III, IV &amp; V Flashcards (45 High-Yield Cards)</h2>" +
        '<p class="muted" style="font-size:0.875rem;margin-top:4px">Tap card or press Space to flip · Left / Right arrows to navigate.</p>' +
        "</div>" +
        '<div class="row-wrap">' +
        '<button type="button" id="egcFcShuffleBtn" class="btn btn--sm ' +
        (isShuffled ? "btn--primary" : "btn--secondary") +
        '" aria-pressed="' +
        (isShuffled ? "true" : "false") +
        '">' +
        (isShuffled ? "Shuffled" : "Shuffle Deck") +
        "</button>" +
        '<button type="button" id="egcFcResetBtn" class="btn btn--sm btn--secondary">Reset Progress</button>' +
        "</div>" +
        "</div>" +
        '<div class="stack" style="gap:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:0.875rem">' +
        "<strong>Mastery Progress</strong>" +
        '<span class="mono">' +
        masteredTotal +
        " / " +
        totalCount +
        " Mastered (" +
        pctMastered +
        "%)</span>" +
        "</div>" +
        '<div class="progress-track"><div class="progress-fill" style="width:' +
        pctMastered +
        '%"></div></div>' +
        "</div>" +
        '<div class="fc3d-pills" role="group" aria-label="Filter flashcards by unit">' +
        '<button type="button" class="btn btn--sm ' +
        (unitFilter === "all" ? "btn--primary" : "btn--secondary") +
        '" data-fc-unit="all">All Units (' +
        totalCount +
        ")</button>" +
        '<button type="button" class="btn btn--sm ' +
        (unitFilter === "3" ? "btn--primary" : "btn--secondary") +
        '" data-fc-unit="3">Unit III (' +
        u3Count +
        ")</button>" +
        '<button type="button" class="btn btn--sm ' +
        (unitFilter === "4" ? "btn--primary" : "btn--secondary") +
        '" data-fc-unit="4">Unit IV (' +
        u4Count +
        ")</button>" +
        '<button type="button" class="btn btn--sm ' +
        (unitFilter === "5" ? "btn--primary" : "btn--secondary") +
        '" data-fc-unit="5">Unit V (' +
        u5Count +
        ")</button>" +
        "</div>" +
        "</div>" +
        (card
          ? '<div class="stack">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<span id="egcFcCounter" class="badge badge--accent mono">Card ' +
            (index + 1) +
            " of " +
            pool.length +
            "</span>" +
            '<span class="muted" style="font-size:0.875rem">Topic: <strong>' +
            esc(card.topic) +
            "</strong></span>" +
            "</div>" +
            '<div class="fc3d-scene">' +
            '<div id="egcFcCardTap" class="fc3d-card' +
            (flipped ? " is-flipped" : "") +
            '" role="button" tabindex="0" aria-pressed="' +
            (flipped ? "true" : "false") +
            '" aria-label="Flashcard ' +
            (index + 1) +
            " of " +
            pool.length +
            ': tap or press Space to flip">' +
            '<div class="fc3d-face fc3d-face--front">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
            '<div class="row-wrap"><span class="badge badge--accent">' +
            esc(card.unitLabel) +
            '</span><span class="badge badge--neutral">' +
            esc(card.topic) +
            "</span></div>" +
            '<span class="badge ' +
            stateBadgeClass +
            '">' +
            esc(stateLabel) +
            "</span>" +
            "</div>" +
            '<div class="fc3d-prompt">' +
            esc(card.front) +
            "</div>" +
            '<div class="muted mono" style="font-size:0.8125rem">Front · Prompt — Tap card or press Space to flip</div>' +
            "</div>" +
            '<div class="fc3d-face fc3d-face--back">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
            '<div class="row-wrap"><span class="badge badge--accent">' +
            esc(card.unitLabel) +
            ' · Answer</span><span class="badge ' +
            stateBadgeClass +
            '">' +
            esc(stateLabel) +
            "</span></div>" +
            '<span class="muted mono" style="font-size:0.8125rem">Back · Rule &amp; Correction</span>' +
            "</div>" +
            '<div class="stack" style="gap:10px">' +
            '<div class="fc3d-answer">' +
            esc(card.back) +
            "</div>" +
            (card.example ? '<div class="fc3d-example">' + esc(card.example) + "</div>" : "") +
            "</div>" +
            '<div class="row-wrap" style="justify-content:space-between;padding-top:8px;border-top:1px solid var(--line)">' +
            '<div class="row-wrap">' +
            '<button type="button" class="btn btn--sm btn--primary" data-fc-rate="mastered">Got It (Mastered)</button>' +
            '<button type="button" class="btn btn--sm btn--secondary" data-fc-rate="review">Review Again</button>' +
            "</div>" +
            '<span class="muted mono" style="font-size:0.8125rem">Tap card to flip back</span>' +
            "</div>" +
            "</div>" +
            "</div>" +
            "</div>" +
            '<div class="row-wrap" style="justify-content:space-between">' +
            '<div class="row-wrap">' +
            '<button type="button" id="egcFcPrevBtn" class="btn btn--sm btn--secondary">Previous</button>' +
            '<button type="button" id="egcFcFlipBtn" class="btn btn--sm btn--secondary">' +
            (flipped ? "Show Prompt" : "Flip Card") +
            "</button>" +
            '<button type="button" id="egcFcNextBtn" class="btn btn--sm btn--primary">Next Card</button>' +
            "</div>" +
            '<span class="muted" style="font-size:0.8125rem">Saved offline to device progress</span>' +
            "</div>" +
            "</div>"
          : '<div class="callout">No flashcards match this filter.</div>') +
        "</div>";

      host.querySelectorAll("[data-fc-unit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          applyFilter(btn.getAttribute("data-fc-unit"));
        });
      });

      const shuffleBtn = document.getElementById("egcFcShuffleBtn");
      if (shuffleBtn) {
        shuffleBtn.addEventListener("click", function () {
          isShuffled = !isShuffled;
          currentOrder = isShuffled ? shuffleCopy(deck) : deck.slice();
          index = 0;
          flipped = false;
          draw();
        });
      }

      const resetBtn = document.getElementById("egcFcResetBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          statusMap = {};
          saveStatusMap(statusMap);
          deck.forEach(function (c) {
            syncCardToProgress(c.id, null);
          });
          flipped = false;
          index = 0;
          if (window.CS && window.CS.toast) window.CS.toast("26EGC01 flashcard progress reset.");
          draw();
        });
      }

      const cardTap = document.getElementById("egcFcCardTap");
      function toggleFlip() {
        if (!cardTap) return;
        flipped = !flipped;
        cardTap.classList.toggle("is-flipped", flipped);
        cardTap.setAttribute("aria-pressed", flipped ? "true" : "false");
        const flipBtn = document.getElementById("egcFcFlipBtn");
        if (flipBtn) flipBtn.textContent = flipped ? "Show Prompt" : "Flip Card";
      }
      if (cardTap) {
        cardTap.addEventListener("click", function (e) {
          const tgt = /** @type {Element|null} */ (e.target);
          if (tgt && tgt.closest("[data-fc-rate]")) return;
          toggleFlip();
        });
      }

      host.querySelectorAll("[data-fc-rate]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          if (!card) return;
          const rate = btn.getAttribute("data-fc-rate");
          statusMap[card.id] = rate;
          saveStatusMap(statusMap);
          syncCardToProgress(card.id, rate);
          if (window.CS && window.CS.toast) {
            window.CS.toast(rate === "mastered" ? "Marked Mastered!" : "Queued for Review Again.");
          }
          flipped = false;
          if (index < pool.length - 1) index++;
          else index = 0;
          draw();
        });
      });

      const prevBtn = document.getElementById("egcFcPrevBtn");
      const nextBtn = document.getElementById("egcFcNextBtn");
      const flipBtn = document.getElementById("egcFcFlipBtn");
      if (prevBtn) {
        prevBtn.addEventListener("click", function () {
          flipped = false;
          index = index > 0 ? index - 1 : Math.max(0, pool.length - 1);
          draw();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", function () {
          flipped = false;
          index = index < pool.length - 1 ? index + 1 : 0;
          draw();
        });
      }
      if (flipBtn) {
        flipBtn.addEventListener("click", toggleFlip);
      }

      if (!keyWired) {
        keyWired = true;
        document.addEventListener("keydown", function (e) {
          if (host.hidden) return;
          const t = /** @type {Element|null} */ (e.target);
          if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
          if (t && t.closest && t.closest('[role="tab"]')) return;
          const openModal = document.querySelector(".modal-backdrop.open, .reader-backdrop.open");
          if (openModal) return;

          if (e.code === "Space") {
            if (t && t.tagName === "BUTTON") return;
            e.preventDefault();
            toggleFlip();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            const curPool = filteredDeck();
            flipped = false;
            index = index < curPool.length - 1 ? index + 1 : 0;
            draw();
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            const curPool = filteredDeck();
            flipped = false;
            index = index > 0 ? index - 1 : Math.max(0, curPool.length - 1);
            draw();
          }
        });
      }
    }

    draw();
  }

  window.CS_EGC_FLASHCARDS = {
    render: render
  };

  if (window.CSFeatures) {
    window.CSFeatures.register({
      id: "egc-flashcards",
      title: "Communicative English 3D Flashcards (Units III-V)",
      pages: ["subject"],
      priority: 31,
      mount: function () {
        return !!document.getElementById("panel-flashcards");
      }
    });
  }
})();
