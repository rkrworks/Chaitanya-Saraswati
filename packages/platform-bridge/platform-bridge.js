(function (root) {
  function detectRuntime() {
    if (root.__CS_FORCED_ADAPTER__) return root.__CS_FORCED_ADAPTER__;
    if (root.__TAURI__ || root.__TAURI_INTERNALS__) return "tauri";
    if (root.Capacitor && typeof root.Capacitor.isNativePlatform === "function" && root.Capacitor.isNativePlatform()) {
      return "capacitor";
    }
    return "web";
  }

  function detectOS() {
    const rt = detectRuntime();
    if (rt === "capacitor" && root.Capacitor && typeof root.Capacitor.getPlatform === "function") {
      const p = String(root.Capacitor.getPlatform() || "").toLowerCase();
      if (p === "ios" || p === "android") return p;
    }
    const nav = /** @type {{ userAgent?: string, platform?: string }} */ (root.navigator || {});
    const ua = String(nav.userAgent || "").toLowerCase();
    const plat = String(nav.platform || "").toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return "ios";
    if (/android/.test(ua)) return "android";
    if (/mac/.test(plat) || /mac os/.test(ua)) return "macos";
    if (/win/.test(plat) || /windows/.test(ua)) return "windows";
    if (/linux/.test(plat) || /linux/.test(ua)) return "linux";
    return "web";
  }

  function activeAdapter() {
    const rt = detectRuntime();
    if (rt === "tauri" && root.__CS_TAURI_ADAPTER__) return root.__CS_TAURI_ADAPTER__;
    if (rt === "capacitor" && root.__CS_CAPACITOR_ADAPTER__) return root.__CS_CAPACITOR_ADAPTER__;
    return (
      root.__CS_WEB_ADAPTER__ || {
        name: "fallback",
        getStorageItem: function () {
          return Promise.resolve(null);
        },
        setStorageItem: function () {
          return Promise.resolve(false);
        },
        removeStorageItem: function () {
          return Promise.resolve(false);
        },
        openDocument: function () {
          return Promise.resolve(false);
        },
        syncStatusBar: function () {
          return Promise.resolve(false);
        },
        haptic: function () {
          return Promise.resolve(false);
        },
        registerBackButton: function () {
          return false;
        },
        scheduleReminder: function () {
          return Promise.resolve(false);
        },
        updateTrayPomodoro: function () {
          return Promise.resolve(false);
        }
      }
    );
  }

  function isAppleOS() {
    const os = detectOS();
    return os === "macos" || os === "ios";
  }

  const CSPlatform = {
    getRuntime: detectRuntime,
    getOS: detectOS,
    isNative: function () {
      return detectRuntime() !== "web";
    },
    shortcutLabel: function (key) {
      const mod = isAppleOS() ? "\u2318" : "Ctrl+";
      return mod + String(key || "K").toUpperCase();
    },
    storage: {
      getItem: function (key) {
        return activeAdapter().getStorageItem(key);
      },
      setItem: function (key, val) {
        return activeAdapter().setStorageItem(key, val);
      },
      removeItem: function (key) {
        return activeAdapter().removeStorageItem(key);
      }
    },
    openDocument: function (opts) {
      return activeAdapter().openDocument(opts);
    },
    syncStatusBar: function (theme) {
      return activeAdapter().syncStatusBar(theme);
    },
    haptic: function (kind) {
      return activeAdapter().haptic(kind || "light");
    },
    registerBackButton: function (handler) {
      return activeAdapter().registerBackButton(handler);
    },
    scheduleReminder: function (opts) {
      return activeAdapter().scheduleReminder(opts);
    },
    updateTrayPomodoro: function (state) {
      return activeAdapter().updateTrayPomodoro(state);
    },
    setAdapterForTest: function (name) {
      root.__CS_FORCED_ADAPTER__ = name || "";
    }
  };

  root.CSPlatform = CSPlatform;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = CSPlatform;
  }
})(typeof window !== "undefined" ? window : globalThis);
