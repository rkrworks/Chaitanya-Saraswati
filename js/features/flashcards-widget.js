import { isCardDue, scheduleCardState } from "../logic/leitner.js";

/**
 * Renders swipeable Leitner spaced-repetition flashcards for a subject.
 * @param {HTMLElement | null} host
 * @param {string} code
 * @param {any} unitData
 */
export function renderFlashcards(host, code, unitData) {
  if (!host || !unitData) return;
  const fmt = function (s) {
    return window.CS.formatMath(s, code);
  };
  /** @type {Array<{id: string, unit: number, front: string, back: string}>} */
  const cards = [];
  unitData.units.forEach(function (u) {
    (u.quickGlance || []).forEach(function (g, i) {
      cards.push({
        id: code + "-U" + u.unit + "-QG-" + i,
        unit: u.unit,
        front: "Unit " + u.unit + " Recall Point #" + (i + 1),
        back: g
      });
    });
    (u.keyConcepts || []).forEach(function (k, i) {
      const splitIdx = k.indexOf(":");
      const front =
        splitIdx > 0 && splitIdx < 45 ? k.slice(0, splitIdx) : "Unit " + u.unit + " Key Concept #" + (i + 1);
      const back = splitIdx > 0 && splitIdx < 45 ? k.slice(splitIdx + 1).trim() : k;
      cards.push({ id: code + "-U" + u.unit + "-KC-" + i, unit: u.unit, front: front, back: back });
    });
  });

  let activeUnit = "all";
  let flipped = false;
  let currentIdx = 0;

  function getDueCards() {
    const prog = window.CS.getProgress();
    const now = Date.now();
    return cards.filter(function (c) {
      if (activeUnit !== "all" && String(c.unit) !== activeUnit) return false;
      return isCardDue(prog.flashcards[c.id], now);
    });
  }

  function draw() {
    if (!host) return;
    const prog = window.CS.getProgress();
    const filteredAll = cards.filter(function (c) {
      return activeUnit === "all" || String(c.unit) === activeUnit;
    });
    const due = getDueCards();
    const pool = due.length ? due : filteredAll;
    if (currentIdx >= pool.length) currentIdx = 0;
    const card = pool[currentIdx];
    const box = card && prog.flashcards[card.id] ? prog.flashcards[card.id].box : 1;

    const unitOpts =
      '<option value="all">All Units (' +
      cards.length +
      " cards)</option>" +
      unitData.units
        .map(function (u) {
          return (
            '<option value="' +
            u.unit +
            '"' +
            (activeUnit === String(u.unit) ? " selected" : "") +
            ">Unit " +
            u.unit +
            "</option>"
          );
        })
        .join("");

    host.innerHTML =
      '<div class="card">' +
      '<div class="section-head" style="margin-bottom:0">' +
      '<div><h3>Spaced-Repetition Flashcards (Leitner)</h3><p class="muted" style="font-size:0.875rem">' +
      due.length +
      " due now · " +
      filteredAll.length +
      " total cards · Press Space to flip</p></div>" +
      '<select id="fcUnitSel" class="select-input" aria-label="Filter flashcards by unit">' +
      unitOpts +
      "</select>" +
      "</div>" +
      (card
        ? '<div class="flashcard-wrap">' +
          '<button type="button" id="fcCardBtn" class="flashcard" aria-pressed="' +
          (flipped ? "true" : "false") +
          '">' +
          '<div class="row-wrap" style="justify-content:space-between;width:100%">' +
          '<span class="badge badge--accent">Unit ' +
          card.unit +
          " · Box " +
          box +
          "/5</span>" +
          '<span class="muted mono" style="font-size:0.8125rem">' +
          (flipped ? "Answer" : "Prompt (Click or Space)") +
          "</span>" +
          "</div>" +
          '<div style="font-weight:600;font-size:1.125rem">' +
          (flipped ? fmt(card.back) : fmt(card.front)) +
          "</div>" +
          "</button>" +
          "</div>" +
          '<div class="row-wrap" style="justify-content:space-between">' +
          '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm btn--secondary" data-rate="again">Again (1m)</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-rate="good">Good (+1 box)</button>' +
          '<button type="button" class="btn btn--sm btn--primary" data-rate="easy">Easy (+2 boxes)</button>' +
          "</div>" +
          '<button type="button" id="fcNextBtn" class="btn btn--sm btn--secondary">Skip Card</button>' +
          "</div>"
        : '<p class="muted">No flashcards available for this filter.</p>') +
      "</div>";

    const selEl = document.getElementById("fcUnitSel");
    if (selEl instanceof HTMLSelectElement) {
      selEl.addEventListener("change", function () {
        activeUnit = selEl.value;
        currentIdx = 0;
        flipped = false;
        draw();
      });
    }

    function rateActiveCard(rate) {
      if (!card) return;
      const p = window.CS.getProgress();
      const next = scheduleCardState(p.flashcards[card.id], rate);
      p.flashcards[card.id] = next;
      window.CS.saveProgress(p);
      flipped = false;
      currentIdx = (currentIdx + 1) % Math.max(1, pool.length);
      window.CS.toast("Card moved to Box " + next.box);
      draw();
    }

    const fcBtn = document.getElementById("fcCardBtn");
    if (fcBtn) {
      let touchStartX = 0;
      let touchStartY = 0;
      let lastDx = 0;
      let swiped = false;
      const reduceMotion = document.documentElement.getAttribute("data-reduce-motion") === "true";

      fcBtn.addEventListener(
        "touchstart",
        function (e) {
          if (!e.touches || !e.touches[0]) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          lastDx = 0;
          swiped = false;
        },
        { passive: true }
      );

      fcBtn.addEventListener(
        "touchmove",
        function (e) {
          if (!e.touches || !e.touches[0]) return;
          const dx = e.touches[0].clientX - touchStartX;
          const dy = e.touches[0].clientY - touchStartY;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
            lastDx = dx;
            fcBtn.classList.toggle("is-swiping-right", dx >= 60);
            fcBtn.classList.toggle("is-swiping-left", dx <= -60);
            if (!reduceMotion) {
              const clamp = Math.max(-90, Math.min(90, dx * 0.45));
              fcBtn.style.transform = "translateX(" + clamp + "px) rotate(" + (clamp * 0.05).toFixed(2) + "deg)";
            }
          }
        },
        { passive: true }
      );

      fcBtn.addEventListener("touchend", function () {
        fcBtn.classList.remove("is-swiping-right", "is-swiping-left");
        fcBtn.style.transform = "";
        if (lastDx >= 60) {
          swiped = true;
          rateActiveCard("good");
        } else if (lastDx <= -60) {
          swiped = true;
          rateActiveCard("again");
        }
        lastDx = 0;
      });

      fcBtn.addEventListener("click", function () {
        if (swiped) {
          swiped = false;
          return;
        }
        flipped = !flipped;
        draw();
      });
      fcBtn.addEventListener("keydown", function (e) {
        if (e.code === "Space") {
          e.preventDefault();
          flipped = !flipped;
          draw();
        }
      });
    }

    const nextBtn = document.getElementById("fcNextBtn");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        currentIdx = (currentIdx + 1) % pool.length;
        flipped = false;
        draw();
      });
    }

    host.querySelectorAll("[data-rate]").forEach(function (b) {
      b.addEventListener("click", function () {
        rateActiveCard(b.getAttribute("data-rate") || "good");
      });
    });
  }
  draw();
}

/**
 * Renders the filterable formula sheet with one-click copy for formula-heavy theory subjects.
 * @param {HTMLElement | null} host
 * @param {string} code
 * @param {any} unitData
 */
export function renderFormulaDrawer(host, code, unitData) {
  if (!host || (code !== "26MTC01" && code !== "26PYC01" && code !== "26ECC40")) return;
  const fmt = function (s) {
    return window.CS.formatMath(s, code);
  };
  /** @type {Array<{unit: number, text: string}>} */
  const formulas = [];
  unitData.units.forEach(function (u) {
    u.keyConcepts.concat(u.quickGlance).forEach(function (item) {
      if (/[=<>/^]|sqrt|lambda|theta|rho|hbar|alpha|beta|ohm|V_|I_|R_/i.test(item)) {
        formulas.push({ unit: u.unit, text: item });
      }
    });
  });

  let fUnit = "all";
  function draw() {
    if (!host) return;
    const list = formulas.filter(function (f) {
      return fUnit === "all" || String(f.unit) === fUnit;
    });
    host.innerHTML =
      '<details class="card" open>' +
      '<summary style="cursor:pointer;font-weight:600;font-size:1.0625rem">Interactive Formula Sheet (' +
      list.length +
      " items) — Filter &amp; One-Click Copy</summary>" +
      '<div class="filter-bar" style="margin-top:12px;margin-bottom:8px">' +
      '<label for="formulaUnitSel" class="muted">Filter Unit:</label>' +
      '<select id="formulaUnitSel" class="select-input">' +
      '<option value="all">All Units</option>' +
      unitData.units
        .map(function (u) {
          return (
            '<option value="' +
            u.unit +
            '"' +
            (fUnit === String(u.unit) ? " selected" : "") +
            ">Unit " +
            u.unit +
            "</option>"
          );
        })
        .join("") +
      "</select>" +
      "</div>" +
      '<div class="stack" style="gap:8px">' +
      list
        .map(function (f, i) {
          return (
            '<div class="glance-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
            '<div><span class="badge badge--accent" style="margin-right:8px">U' +
            f.unit +
            "</span><span>" +
            fmt(f.text) +
            "</span></div>" +
            '<button type="button" class="btn btn--sm btn--secondary" data-copy-f="' +
            i +
            '">Copy</button>' +
            "</div>"
          );
        })
        .join("") +
      "</div>" +
      "</details>";

    const fSel = document.getElementById("formulaUnitSel");
    if (fSel instanceof HTMLSelectElement) {
      fSel.addEventListener("change", function () {
        fUnit = fSel.value;
        draw();
      });
    }
    host.querySelectorAll("[data-copy-f]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const item = list[Number(btn.getAttribute("data-copy-f"))];
        if (item) window.CS.copyText(item.text, "Formula");
      });
    });
  }
  draw();
}
