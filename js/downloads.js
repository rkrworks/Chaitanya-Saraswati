(function () {
  "use strict";

  const RELEASES_PAGE = "https://github.com/rkrworks/Chaitanya-Saraswati/releases/latest";
  const ALL_RELEASES_PAGE = "https://github.com/rkrworks/Chaitanya-Saraswati/releases";
  const SOURCE_ARCHIVE_URL = "https://github.com/rkrworks/Chaitanya-Saraswati/archive/refs/heads/main.zip";
  const RELEASE_API = "https://api.github.com/repos/rkrworks/Chaitanya-Saraswati/releases/latest";
  const DEFAULT_VERSION = "v3.6.0";

  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("pwaInstallBtn");
    if (btn) {
      btn.hidden = false;
      btn.textContent = "Install Web App Now (Offline PWA)";
    }
  });

  const PLATFORMS = [
    {
      id: "windows",
      name: "Windows PC",
      badge: "Windows 10 / 11 (x64)",
      runtime: "Tauri 2 Native Desktop App",
      summary:
        "Native Win32 desktop window with instant offline SQLite-free bundle storage, keyboard shortcuts (Ctrl+K, Esc), and native OS file opening.",
      specs: [
        "Format: .exe (NSIS Setup) & .msi (Enterprise Installer)",
        "Requirements: Windows 10 or 11 (64-bit) · WebView2",
        "All 186 PDFs, PPTs, DOCXs, CAD DWGs & PYQs bundled offline"
      ],
      buttons: [
        { label: "Download .exe Installer", pattern: /\.exe$/i, primary: true },
        { label: "Download .msi Package", pattern: /\.msi$/i, primary: false }
      ],
      note: "If Windows SmartScreen prompts on first open of a new community build, select More info -> Run anyway."
    },
    {
      id: "macos",
      name: "macOS",
      badge: "Apple Silicon (M1–M4) & Intel",
      runtime: "Universal Tauri 2 Desktop App",
      summary:
        "Universal macOS .dmg build running natively on Apple Silicon and Intel Macs with Cmd+K search, native Quick Look PDFs, and zero Chromium overhead.",
      specs: [
        "Format: .dmg (universal-apple-darwin)",
        "Requirements: macOS 11 Big Sur or later",
        "Shortcuts: Cmd+K search · Full light/dark titlebar sync"
      ],
      buttons: [{ label: "Download Universal .dmg", pattern: /\.dmg$/i, primary: true }],
      note: "Drag Chaitanya Saraswati.app into Applications. On first launch of an unsigned build, right-click the app icon -> Open."
    },
    {
      id: "linux",
      name: "Linux",
      badge: "Ubuntu · Debian · Fedora · Arch",
      runtime: "Tauri 2 Native Linux App",
      summary:
        "Lightweight WebKitGTK native desktop client packaged for every major Linux distribution as portable AppImage, .deb, and .rpm.",
      specs: [
        "Format: .AppImage (Portable), .deb (Debian/Ubuntu), .rpm (Fedora)",
        "Requirements: x86_64 · WebKitGTK 4.1 & GTK 3",
        "Portable AppImage works immediately with chmod +x"
      ],
      buttons: [
        { label: "Download .AppImage", pattern: /\.AppImage$/i, primary: true },
        { label: "Download .deb", pattern: /\.deb$/i, primary: false },
        { label: "Download .rpm", pattern: /\.rpm$/i, primary: false }
      ],
      note: "For AppImage: run chmod +x Chaitanya-Saraswati*.AppImage && ./Chaitanya-Saraswati*.AppImage in Terminal."
    },
    {
      id: "android",
      name: "Android",
      badge: "Android 8.0+ Phones & Tablets",
      runtime: "Capacitor Native Android App",
      summary:
        "Hardware back-button navigation, Preferences persistent study storage, native FileOpener for CAD/PDF/PPT documents, and haptic exam feedback.",
      specs: [
        "Format: Direct Signed .apk & Google Play .aab bundle",
        "Requirements: Android 8.0 (API 26) or higher",
        "Includes offline service worker cache & thumb-zone nav bar"
      ],
      buttons: [
        { label: "Download Android .apk", pattern: /\.apk$/i, primary: true },
        { label: "Play Store .aab & Releases", pattern: /\.aab$/i, primary: false }
      ],
      note: "Alternatively, open chaitanya-saraswati in Chrome on Android and tap Menu -> Install app for zero-APK instant PWA install."
    },
    {
      id: "ios",
      name: "iOS & iPadOS",
      badge: "iPhone & iPad (iOS 14+)",
      runtime: "Capacitor iOS + Safari Offline App",
      summary:
        "Full Safe-Area notch adaptation, Apple Pencil / touch flashcards, Capacitor native iOS bridge, or zero-install Safari Home Screen mode.",
      specs: [
        "Format: App Store / TestFlight IPA & Offline Safari Web App",
        "Requirements: iOS 14 / iPadOS 14 or newer",
        "In Safari: Share icon -> Add to Home Screen works 100% offline"
      ],
      buttons: [
        { label: "iOS IPA / Release Archive", pattern: /\.ipa$/i, primary: true },
        { label: "Open Offline Web Portal", href: "../index.html", primary: false }
      ],
      note: "Students on iPhone/iPad can install offline immediately: tap Safari Share -> Add to Home Screen -> Open."
    },
    {
      id: "web",
      name: "Portable Offline ZIP & Web PWA",
      badge: "Any OS · Zero Install · USB / Pendrive",
      runtime: "100% Static Offline Portal (file://)",
      summary:
        "Download the complete repository ZIP, unzip anywhere on Windows/macOS/Linux/Chromebook, and double-click index.html — works cleanly with zero server or internet.",
      specs: [
        "Format: Portable ZIP Archive · Instant PWA Install",
        "Requirements: Any modern Chromium, Firefox, or Safari browser",
        "Includes all 10 courses, 400 MCQs, 225 revision Qs & 186 materials"
      ],
      buttons: [
        { label: "Download Offline Portal ZIP", href: SOURCE_ARCHIVE_URL, primary: true },
        { label: "Launch Web Portal Now", href: "../index.html", primary: false }
      ],
      note: "Great for lab computers without admin rights or USB pen drives during exam preparation."
    }
  ];

  function detectVisitorOS() {
    if (window.CSPlatform && typeof window.CSPlatform.getOS === "function") {
      const os = window.CSPlatform.getOS();
      if (os && os !== "web") return os;
    }
    const ua = navigator.userAgent || "";
    const plat = navigator.platform || "";
    if (/Android/i.test(ua)) return "android";
    if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
    if (/Win/i.test(plat) || /Windows/i.test(ua)) return "windows";
    if (/Mac/i.test(plat) || /Mac OS/i.test(ua)) return "macos";
    if (/Linux|X11/i.test(plat) || /Linux/i.test(ua)) return "linux";
    return "web";
  }

  function findMatchingAsset(assets, pattern) {
    if (!Array.isArray(assets) || !pattern) return null;
    for (let i = 0; i < assets.length; i++) {
      if (assets[i] && assets[i].name && pattern.test(assets[i].name)) {
        return assets[i];
      }
    }
    return null;
  }

  function formatSize(bytes) {
    if (!bytes || typeof bytes !== "number") return "";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? mb.toFixed(1) + " MB" : Math.round(bytes / 1024) + " KB";
  }

  function esc(str) {
    return window.CS ? window.CS.escapeHtml(str) : String(str || "");
  }

  function renderBanner(detectedId, releaseInfo) {
    const host = document.getElementById("detectedOsBanner");
    if (!host) return;
    const match =
      PLATFORMS.find(function (p) {
        return p.id === detectedId;
      }) || PLATFORMS[5];
    const ver = releaseInfo && releaseInfo.tag_name ? releaseInfo.tag_name : DEFAULT_VERSION;
    const primarySpec = match.buttons[0];
    const matchedAsset =
      releaseInfo && primarySpec.pattern ? findMatchingAsset(releaseInfo.assets, primarySpec.pattern) : null;
    const href = primarySpec.href || (matchedAsset ? matchedAsset.browser_download_url : RELEASES_PAGE);
    const label = matchedAsset ? primarySpec.label + " (" + formatSize(matchedAsset.size) + ")" : primarySpec.label;
    const isExt = href.indexOf("https://") === 0 || href.indexOf("http://") === 0;

    host.innerHTML =
      '<div class="download-strip">' +
      '<div class="stack" style="gap:6px">' +
      '<div class="row-wrap">' +
      '<span class="badge badge--accent">Detected OS: ' +
      esc(match.name) +
      "</span>" +
      '<span class="badge badge--neutral">Latest Version: ' +
      esc(ver) +
      "</span>" +
      "</div>" +
      "<strong>Recommended for your device: " +
      esc(match.runtime) +
      "</strong>" +
      '<p class="muted" style="font-size:0.9375rem;max-width:60ch">' +
      esc(match.summary) +
      "</p>" +
      "</div>" +
      '<div class="os-pill-row">' +
      '<a class="btn btn--primary" href="' +
      esc(href) +
      '"' +
      (isExt ? ' target="_blank" rel="noopener"' : "") +
      ">" +
      esc(label) +
      "</a>" +
      '<button type="button" id="pwaInstallBtn" class="btn btn--secondary"' +
      (deferredInstallPrompt ? "" : " hidden") +
      ">Install Web App Now (Offline PWA)</button>" +
      '<button type="button" id="checkReleaseBtn" class="btn btn--secondary">Check Live Release Status</button>' +
      "</div>" +
      "</div>";

    const pwaBtn = document.getElementById("pwaInstallBtn");
    if (pwaBtn) {
      pwaBtn.addEventListener("click", function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function () {
          deferredInstallPrompt = null;
          pwaBtn.hidden = true;
        });
      });
    }

    const checkBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("checkReleaseBtn"));
    if (checkBtn) {
      checkBtn.addEventListener("click", function () {
        checkBtn.disabled = true;
        checkBtn.textContent = "Checking GitHub Releases...";
        fetchReleaseMetadata(function (data) {
          renderBanner(detectedId, data);
          renderGrid(detectedId, data);
          if (window.CS && window.CS.showToast) {
            window.CS.showToast(
              data ? "Loaded GitHub Release " + data.tag_name : "Showing direct GitHub Releases links."
            );
          }
        });
      });
    }
  }

  function renderGrid(detectedId, releaseInfo) {
    const grid = document.getElementById("downloadPlatformGrid");
    if (!grid) return;

    const ordered = PLATFORMS.slice().sort(function (a, b) {
      if (a.id === detectedId && b.id !== detectedId) return -1;
      if (b.id === detectedId && a.id !== detectedId) return 1;
      return 0;
    });

    const assets = releaseInfo && Array.isArray(releaseInfo.assets) ? releaseInfo.assets : [];

    grid.innerHTML = ordered
      .map(function (p) {
        const isRec = p.id === detectedId;
        const specItems = p.specs
          .map(function (s) {
            return "<li>" + esc(s) + "</li>";
          })
          .join("");

        const actionButtons = p.buttons
          .map(function (b) {
            const asset = b.pattern ? findMatchingAsset(assets, b.pattern) : null;
            const href = b.href || (asset ? asset.browser_download_url : RELEASES_PAGE);
            const sizeSuffix = asset && asset.size ? " · " + formatSize(asset.size) : "";
            const isExt = href.indexOf("https://") === 0 || href.indexOf("http://") === 0;
            const cls = b.primary ? "btn btn--primary" : "btn btn--secondary";
            return (
              '<a class="' +
              cls +
              '" href="' +
              esc(href) +
              '"' +
              (isExt ? ' target="_blank" rel="noopener"' : "") +
              ">" +
              esc(b.label + sizeSuffix) +
              "</a>"
            );
          })
          .join("");

        return (
          '<article class="card download-card' +
          (isRec ? " is-recommended" : "") +
          '" id="os-' +
          esc(p.id) +
          '">' +
          '<div class="row-wrap" style="justify-content:space-between">' +
          '<span class="badge ' +
          (isRec ? "badge--accent" : "badge--neutral") +
          '">' +
          esc(isRec ? "Recommended for your device" : p.badge) +
          "</span>" +
          '<span class="muted" style="font-size:0.8125rem">' +
          esc(p.runtime) +
          "</span>" +
          "</div>" +
          "<div>" +
          '<h2 style="font-size:1.35rem">' +
          esc(p.name) +
          "</h2>" +
          '<p class="muted" style="font-size:0.9375rem;margin-top:6px">' +
          esc(p.summary) +
          "</p>" +
          "</div>" +
          '<ul class="download-meta-list">' +
          specItems +
          "</ul>" +
          '<div class="os-pill-row" style="margin-top:auto;padding-top:8px">' +
          actionButtons +
          "</div>" +
          '<p class="muted" style="font-size:0.8125rem;border-top:1px solid var(--line);padding-top:10px;margin:0">' +
          esc(p.note) +
          "</p>" +
          "</article>"
        );
      })
      .join("");

    const relLink = /** @type {HTMLAnchorElement|null} */ (document.getElementById("allReleasesLink"));
    if (relLink) {
      relLink.href = ALL_RELEASES_PAGE;
    }
  }

  function fetchReleaseMetadata(cb) {
    if (typeof fetch !== "function" || !navigator.onLine) {
      cb(null);
      return;
    }
    fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (data) {
        if (data && data.tag_name) cb(data);
        else cb(null);
      })
      .catch(function () {
        cb(null);
      });
  }

  function init() {
    if (window.CSFeatures) {
      window.CSFeatures.register({
        id: "app-downloads",
        title: "Desktop & Mobile App Downloads",
        pages: ["downloads"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("detectedOsBanner") || !!document.getElementById("downloadPlatformGrid");
        }
      });
      if (typeof window.CSFeatures.mountAll === "function") {
        window.CSFeatures.mountAll({ page: "downloads" });
      }
    }
    const detectedId = detectVisitorOS();
    renderBanner(detectedId, null);
    renderGrid(detectedId, null);

    const host = location.hostname || "";
    const isProdOrigin =
      (location.protocol === "https:" || location.protocol === "http:") &&
      (host.endsWith(".vercel.app") || host.endsWith(".github.io"));
    if (isProdOrigin) {
      fetchReleaseMetadata(function (data) {
        if (data) {
          renderBanner(detectedId, data);
          renderGrid(detectedId, data);
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
