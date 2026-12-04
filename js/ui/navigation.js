import { reportError } from "../core/diagnostics.js";
import { escapeHtml } from "../core/escape.js";
import { PREFS_KEY, STORAGE_KEY, THEME_KEY, getProgress, getRootPrefix } from "../storage/progress-store.js";
import { applyPrefs, applyTheme, getPrefs, persistProgress, toggleFocusMode } from "../storage/progress-actions.js";
import { closeGlobalModals, isAnyGlobalModalOpen, openCmdPalette, openShortcutsModal } from "./command-palette.js";
import { showStorageWarning, toast } from "./feedback.js";
import { initPomodoro } from "./pomodoro.js";

/** @type {any} */
let deferredInstallPrompt = null;

/**
 * Checks whether visitor is using iOS Safari outside standalone PWA mode.
 * @returns {boolean}
 */
function isIosSafariNotStandalone() {
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  return isIos && !isStandalone;
}

/**
 * Renders polite install banners in `[data-install-slot]` placeholders.
 */
export function renderInstallContainers() {
  document.querySelectorAll("[data-install-slot]").forEach(function (slot) {
    if (!(slot instanceof HTMLElement)) return;
    if (deferredInstallPrompt) {
      slot.hidden = false;
      slot.innerHTML =
        '<div class="callout callout--ok" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span><strong>Install Chaitanya Saraswati App</strong><br><span class="muted" style="font-size:0.875rem">Add to home screen for fast, full-screen offline study.</span></span>' +
        '<div class="row-wrap">' +
        '<button type="button" class="btn btn--sm btn--primary" data-trigger-pwa-install>Install App</button>' +
        '<button type="button" class="btn btn--sm btn--secondary" data-dismiss-pwa-install>Dismiss</button>' +
        "</div>" +
        "</div>";
    } else if (isIosSafariNotStandalone()) {
      slot.hidden = false;
      slot.innerHTML =
        '<div class="callout" style="font-size:0.875rem">Tap <strong>Share &rarr; Add to Home Screen</strong> in Safari for full-screen offline reading.</div>';
    } else {
      slot.hidden = true;
    }
  });
  document.querySelectorAll("[data-trigger-pwa-install]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice
        .then(function () {
          deferredInstallPrompt = null;
          renderInstallContainers();
        })
        .catch(function (err) {
          deferredInstallPrompt = null;
          reportError("pwa:install", err);
        });
    });
  });
  document.querySelectorAll("[data-dismiss-pwa-install]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const slot = btn.closest("[data-install-slot]");
      if (slot instanceof HTMLElement) slot.hidden = true;
    });
  });
}

/**
 * Initializes header Command Search, Pomodoro, and Display Settings popovers.
 */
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
    '<span class="mono hide-xs" style="font-size:0.75rem;opacity:0.75">' +
    escapeHtml(kLabel) +
    "</span>";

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
    "</div>" +
    "</div>" +
    '<div><div class="muted" style="font-size:0.8125rem;margin-bottom:4px">Text Scale</div>' +
    '<div class="row-wrap">' +
    '<button type="button" class="btn btn--sm btn--secondary" data-font="sm">A-</button>' +
    '<button type="button" class="btn btn--sm btn--secondary" data-font="md">A</button>' +
    '<button type="button" class="btn btn--sm btn--secondary" data-font="lg">A+</button>' +
    '<button type="button" class="btn btn--sm btn--secondary" data-font="xl">A++</button>' +
    "</div>" +
    "</div>" +
    '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefFocusMode"' +
    (prefs.focusMode ? " checked" : "") +
    "><span>Focus Reading Mode</span></label>" +
    '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefDyslexia"' +
    (prefs.dyslexia ? " checked" : "") +
    "><span>Dyslexia spacing mode</span></label>" +
    '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefMotion"' +
    (prefs.reduceMotion ? " checked" : "") +
    "><span>Reduce motion</span></label>" +
    '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="prefCompact"' +
    (prefs.density === "compact" ? " checked" : "") +
    "><span>Compact card density</span></label>" +
    '<div style="border-top:1px solid var(--line);padding-top:8px">' +
    '<div class="muted" style="font-size:0.8125rem;margin-bottom:4px">Print Header (Local Only)</div>' +
    '<input type="text" id="profRollInput" class="text-input" placeholder="Roll No (e.g. 160126737001)" value="' +
    escapeHtml(prof.roll) +
    '" style="margin-bottom:6px">' +
    '<input type="text" id="profNameInput" class="text-input" placeholder="Student Name" value="' +
    escapeHtml(prof.name) +
    '">' +
    "</div>" +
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
    ["26MTC01", "26PYC01", "26CSC01", "26EGC01", "26ECC40", "26PYC02", "26EGC02", "26CSC02", "26MEC02", "26ECC41"]
      .map(function (c) {
        return '<option value="' + c + '">' + c + "</option>";
      })
      .join("") +
    "</select>" +
    '<div class="row-wrap">' +
    '<button type="button" id="pomoStartBtn" class="btn btn--sm btn--primary" style="flex:1">Start</button>' +
    '<button type="button" id="pomoResetBtn" class="btn btn--sm btn--secondary">Reset</button>' +
    '<button type="button" id="pomoModeBtn" class="btn btn--sm btn--secondary">5m Break</button>' +
    "</div>";
  actions.appendChild(pomoPopover);

  initPomodoro(pomoBtn, pomoPopover, popover);

  dispBtn.addEventListener("click", function () {
    pomoPopover.classList.remove("open");
    const open = popover.classList.toggle("open");
    dispBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  const closeDisp = document.getElementById("closeDispBtn");
  if (closeDisp) {
    closeDisp.addEventListener("click", function () {
      popover.classList.remove("open");
      dispBtn.setAttribute("aria-expanded", "false");
    });
  }
  popover.querySelectorAll("[data-set-theme]").forEach(function (b) {
    b.addEventListener("click", function () {
      const th = b.getAttribute("data-set-theme") || "light";
      applyTheme(th);
      toast("Theme: " + th);
    });
  });
  popover.querySelectorAll("[data-font]").forEach(function (b) {
    b.addEventListener("click", function () {
      const p = getPrefs();
      p.fontScale = b.getAttribute("data-font") || "md";
      applyPrefs(p);
    });
  });

  function wirePrefCheck(id, key) {
    const el = document.getElementById(id);
    if (!(el instanceof HTMLInputElement)) return;
    el.addEventListener("change", function () {
      const p = getPrefs();
      if (key === "density") p.density = el.checked ? "compact" : "comfortable";
      else p[key] = el.checked;
      applyPrefs(p);
    });
  }
  wirePrefCheck("prefFocusMode", "focusMode");
  wirePrefCheck("prefDyslexia", "dyslexia");
  wirePrefCheck("prefMotion", "reduceMotion");
  wirePrefCheck("prefCompact", "density");

  function saveProf() {
    const prog = getProgress();
    const rollEl = document.getElementById("profRollInput");
    const nameEl = document.getElementById("profNameInput");
    prog.studentProfile = {
      roll: rollEl instanceof HTMLInputElement ? rollEl.value.trim() : "",
      name: nameEl instanceof HTMLInputElement ? nameEl.value.trim() : ""
    };
    persistProgress(prog);
  }
  const rInp = document.getElementById("profRollInput");
  const nInp = document.getElementById("profNameInput");
  if (rInp) rInp.addEventListener("change", saveProf);
  if (nInp) nInp.addEventListener("change", saveProf);
  const scBtn = document.getElementById("openShortcutsBtn");
  if (scBtn) {
    scBtn.addEventListener("click", function () {
      popover.classList.remove("open");
      openShortcutsModal();
    });
  }
  cmdBtn.addEventListener("click", openCmdPalette);
}

/**
 * Attaches global keyboard shortcuts (`Ctrl+K`, `Esc`, `?`, `t`).
 */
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
      if (isAnyGlobalModalOpen()) closeGlobalModals();
      return;
    }
    const target = e.target;
    const tag = target instanceof HTMLElement ? target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key === "?") {
      e.preventDefault();
      openShortcutsModal();
    } else if (e.key === "t") {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      const next = cur === "light" ? "dark" : cur === "dark" ? "high-contrast" : "light";
      applyTheme(next);
      toast("Theme: " + next);
    }
  });
}

/**
 * Adds offline status pill and Back-to-Top button.
 */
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
  window.addEventListener(
    "scroll",
    function () {
      btt.classList.toggle("visible", window.scrollY > window.innerHeight * 1.3);
    },
    { passive: true }
  );
  btt.addEventListener("click", function () {
    const reduce = document.documentElement.getAttribute("data-reduce-motion") === "true";
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });
}

/**
 * Injects sticky bottom tab navigation on mobile screens (`<= 720px`).
 */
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
  nav.innerHTML = items
    .map(function (it) {
      const active = page === it.key ? ' aria-current="page"' : "";
      return '<a href="' + it.href + '"' + active + ">" + it.svg + "<span>" + it.label + "</span></a>";
    })
    .join("");
  document.body.appendChild(nav);
}

/**
 * Registers the PWA Service Worker when running over HTTP(S).
 */
function registerServiceWorker() {
  if ((location.protocol === "http:" || location.protocol === "https:") && "serviceWorker" in navigator) {
    navigator.serviceWorker.register(getRootPrefix() + "sw.js").catch(function (err) {
      reportError("sw:register", err);
    });
  }
}

/**
 * Initializes header, mobile drawer, keyboard shortcuts, storage listeners, and SW.
 */
export function initNav() {
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    renderInstallContainers();
  });

  const brandSpan = document.querySelector(".site-header .brand > span");
  if (brandSpan && !brandSpan.querySelector(".brand-short")) {
    const fullTxt = brandSpan.textContent;
    brandSpan.innerHTML =
      '<span class="brand-long">' +
      escapeHtml(fullTxt) +
      '</span><span class="brand-short" aria-hidden="true">C. Saraswati</span>';
  }
  const toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "light" ? "dark" : cur === "dark" ? "high-contrast" : "light");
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
        "</div>" +
        '<div data-install-slot="drawer" hidden></div>';
      drawer.appendChild(sec);
    }
    const closeDrawer = function () {
      drawer.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.textContent = "Menu";
    };
    menuBtn.addEventListener("click", function () {
      const open = drawer.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "Close" : "Menu";
    });
    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeDrawer);
    });
    const dp = document.getElementById("drawerPomoBtn");
    if (dp)
      dp.addEventListener("click", function () {
        closeDrawer();
        const pp = document.getElementById("pomoPopover");
        if (pp) pp.classList.toggle("open");
      });
    const ds = document.getElementById("drawerSearchBtn");
    if (ds)
      ds.addEventListener("click", function () {
        closeDrawer();
        openCmdPalette();
      });
    const dt = document.getElementById("drawerThemeBtn");
    if (dt)
      dt.addEventListener("click", function () {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        const next = cur === "light" ? "dark" : cur === "dark" ? "high-contrast" : "light";
        applyTheme(next);
        toast("Theme: " + next);
      });
    const df = document.getElementById("drawerFocusBtn");
    if (df)
      df.addEventListener("click", function () {
        closeDrawer();
        toggleFocusMode();
      });
    const dsc = document.getElementById("drawerShortcutsBtn");
    if (dsc)
      dsc.addEventListener("click", function () {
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

  const page = document.body.getAttribute("data-page") || "";
  if ((page === "subject" || page === "quick-glance") && !document.getElementById("csReadProgressBar")) {
    const bar = document.createElement("div");
    bar.id = "csReadProgressBar";
    bar.className = "read-progress-bar no-print";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    window.addEventListener(
      "scroll",
      function () {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(100, (window.scrollY / max) * 100));
        bar.style.width = pct.toFixed(1) + "%";
      },
      { passive: true }
    );
  }
  if (!document.getElementById("exitFocusPill")) {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.id = "exitFocusPill";
    pill.className = "btn btn--sm btn--primary exit-focus-pill no-print";
    pill.textContent = "Exit Focus";
    pill.addEventListener("click", function () {
      toggleFocusMode(false);
    });
    document.body.appendChild(pill);
  }

  renderInstallContainers();
  window.addEventListener("storage", function (e) {
    if (e.key === THEME_KEY && e.newValue) applyTheme(e.newValue);
    if (e.key === PREFS_KEY && e.newValue) {
      try {
        applyPrefs(JSON.parse(e.newValue));
      } catch (err) {
        reportError("storage:sync-prefs", err);
      }
    }
    if (e.key === STORAGE_KEY) window.dispatchEvent(new CustomEvent("cs:storage-sync"));
  });
  const p = getProgress();
  if ((Object.keys(p.completedUnits).length > 0 || p.quizAttempts.length > 0) && p.lastBackupAt) {
    if ((Date.now() - Date.parse(p.lastBackupAt)) / 86400000 > 14) {
      showStorageWarning(
        "It has been over 14 days since your last progress backup. Export a JSON copy to keep your study history safe."
      );
    }
  }

  if (window.CSPlatform && window.CSPlatform.storage && window.CSPlatform.isNative()) {
    window.CSPlatform.storage
      .getItem(STORAGE_KEY)
      .then(function (nativeRaw) {
        if (!nativeRaw) return;
        const curRaw = localStorage.getItem(STORAGE_KEY);
        if (!curRaw || curRaw.length < nativeRaw.length) {
          localStorage.setItem(STORAGE_KEY, nativeRaw);
          window.dispatchEvent(new CustomEvent("cs:storage-sync"));
        }
      })
      .catch(function (err) {
        reportError("platform:read-storage", err);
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
      if (isAnyGlobalModalOpen()) {
        closeGlobalModals();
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
      mount: function () {
        return !!document.getElementById("cmdkTrigger");
      }
    });
    window.CSFeatures.register({
      id: "pomodoro",
      title: "Header Pomodoro Study Timer",
      pages: ["all"],
      platforms: ["all"],
      priority: 15,
      mount: function () {
        return !!document.getElementById("pomoTrigger");
      }
    });
    if (typeof window.CSFeatures.mountAll === "function") window.CSFeatures.mountAll({ page: page });
  }
  registerServiceWorker();
}
