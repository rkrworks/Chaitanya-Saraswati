import { reportError } from "../core/diagnostics.js";
import { getRootPrefix } from "../storage/progress-store.js";
import { applyTheme, toggleFocusMode } from "../storage/progress-actions.js";
import { openCmdPalette, openShortcutsModal } from "./command-palette.js";
import { toast } from "./feedback.js";

/**
 * Adds offline status pill and Back-to-Top button.
 */
export function initFooterTools() {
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
  let bttRaf = 0;
  let bttVisible = false;
  const syncBtt = function () {
    bttRaf = 0;
    const shouldShow = window.scrollY > window.innerHeight * 1.3;
    if (shouldShow !== bttVisible) {
      bttVisible = shouldShow;
      btt.classList.toggle("visible", shouldShow);
    }
  };
  window.addEventListener(
    "scroll",
    function () {
      if (!bttRaf) bttRaf = window.requestAnimationFrame(syncBtt);
    },
    { passive: true }
  );
  btt.addEventListener("click", function () {
    const reduce =
      document.documentElement.getAttribute("data-reduce-motion") === "true" ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });
}

/**
 * Injects sticky bottom tab navigation on mobile screens (`<= 720px`).
 */
export function initMobileBottomNav() {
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
 * Wires the mobile slide-out drawer tools and navigation close behavior.
 */
export function initMobileDrawer() {
  const menuBtn = document.getElementById("navToggle");
  const drawer = document.getElementById("mobileDrawer");
  if (!menuBtn || !drawer) return;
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
  if (dp) {
    dp.addEventListener("click", function () {
      closeDrawer();
      const pp = document.getElementById("pomoPopover");
      if (pp) pp.classList.toggle("open");
    });
  }
  const ds = document.getElementById("drawerSearchBtn");
  if (ds) {
    ds.addEventListener("click", function () {
      closeDrawer();
      openCmdPalette();
    });
  }
  const dt = document.getElementById("drawerThemeBtn");
  if (dt) {
    dt.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      const next = cur === "light" ? "dark" : cur === "dark" ? "high-contrast" : "light";
      applyTheme(next);
      toast("Theme: " + next);
    });
  }
  const df = document.getElementById("drawerFocusBtn");
  if (df) {
    df.addEventListener("click", function () {
      closeDrawer();
      toggleFocusMode();
    });
  }
  const dsc = document.getElementById("drawerShortcutsBtn");
  if (dsc) {
    dsc.addEventListener("click", function () {
      closeDrawer();
      openShortcutsModal();
    });
  }
}

/**
 * Registers the PWA Service Worker when running over HTTP(S).
 */
export function registerServiceWorker() {
  if ((location.protocol === "http:" || location.protocol === "https:") && "serviceWorker" in navigator) {
    navigator.serviceWorker.register(getRootPrefix() + "sw.js").catch(function (err) {
      reportError("sw:register", err);
    });
  }
}
