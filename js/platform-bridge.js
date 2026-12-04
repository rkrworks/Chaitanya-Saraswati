(function (root) {
  function openIdb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open("cs_offline_db", 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains("kv")) {
          db.createObjectStore("kv");
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbSet(key, val) {
    return openIdb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction("kv", "readwrite");
          tx.objectStore("kv").put(val, key);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            reject(tx.error);
          };
        });
      })
      .catch(function () {
        return false;
      });
  }

  function idbGet(key) {
    return openIdb()
      .then(function (db) {
        return new Promise(function (resolve) {
          const tx = db.transaction("kv", "readonly");
          const req = tx.objectStore("kv").get(key);
          req.onsuccess = function () {
            resolve(req.result != null ? req.result : null);
          };
          req.onerror = function () {
            resolve(null);
          };
        });
      })
      .catch(function () {
        return null;
      });
  }

  const WebAdapter = {
    name: "web",
    getStorageItem: function (key) {
      try {
        return Promise.resolve(typeof localStorage !== "undefined" ? localStorage.getItem(key) : null);
      } catch {
        return idbGet(key);
      }
    },
    setStorageItem: function (key, val) {
      try {
        if (typeof localStorage !== "undefined") localStorage.setItem(key, val);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("web-storage:set", e);
      }
      return idbSet(key, val);
    },
    removeStorageItem: function (key) {
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem(key);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("web-storage:remove", e);
      }
      return openIdb()
        .then(function (db) {
          const tx = db.transaction("kv", "readwrite");
          tx.objectStore("kv").delete(key);
          return true;
        })
        .catch(function () {
          return false;
        });
    },
    openDocument: function (opts) {
      if (!opts) return Promise.resolve(false);
      const isCadOrOffice = /\.(dwg|dxf|docx?|pptx?|xlsx?)$/i.test(opts.fileName || opts.url || "");
      if (!isCadOrOffice && opts.previewUrl && root.CS_READER) {
        root.CS_READER.open(Object.assign({}, opts, { url: opts.previewUrl }));
        return Promise.resolve(true);
      }
      if (opts.downloadUrl && typeof document !== "undefined") {
        const a = document.createElement("a");
        a.href = opts.downloadUrl;
        if (opts.fileName) a.setAttribute("download", opts.fileName);
        a.click();
        return Promise.resolve(true);
      }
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
    scheduleReminder: function (opts) {
      if (typeof Notification === "undefined" || !opts) return Promise.resolve(false);
      if (Notification.permission === "granted") {
        try {
          new Notification(opts.title || "Chaitanya Saraswati", { body: opts.body || "" });
        } catch (e) {
          if (root.CS && root.CS.reportError) root.CS.reportError("notify:create", e);
          return Promise.resolve(false);
        }
        return Promise.resolve(true);
      }
      if (Notification.requestPermission) {
        return Notification.requestPermission()
          .then(function (perm) {
            if (perm === "granted") {
              try {
                new Notification(opts.title || "Chaitanya Saraswati", { body: opts.body || "" });
              } catch (e) {
                if (root.CS && root.CS.reportError) root.CS.reportError("notify:create", e);
                return false;
              }
              return true;
            }
            return false;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(false);
    },
    updateTrayPomodoro: function () {
      return Promise.resolve(false);
    }
  };

  root.__CS_WEB_ADAPTER__ = WebAdapter;
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
  function capPlugins() {
    return (root.Capacitor && root.Capacitor.Plugins) || {};
  }

  const CapacitorAdapter = {
    name: "capacitor",
    getStorageItem: function (key) {
      const pl = capPlugins();
      if (pl.Preferences && typeof pl.Preferences.get === "function") {
        return pl.Preferences.get({ key: key })
          .then(function (res) {
            return res && res.value != null ? res.value : null;
          })
          .catch(function () {
            return null;
          });
      }
      try {
        return Promise.resolve(typeof localStorage !== "undefined" ? localStorage.getItem(key) : null);
      } catch {
        return Promise.resolve(null);
      }
    },
    setStorageItem: function (key, val) {
      try {
        if (typeof localStorage !== "undefined") localStorage.setItem(key, val);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("cap-storage:set", e);
      }
      const pl = capPlugins();
      const tasks = [];
      if (pl.Preferences && typeof pl.Preferences.set === "function") {
        tasks.push(
          pl.Preferences.set({ key: key, value: String(val) }).catch(function (err) {
            if (root.CS && root.CS.reportError) root.CS.reportError("cap-prefs:set", err);
          })
        );
      }
      if (pl.CapacitorSQLite && typeof pl.CapacitorSQLite.execute === "function") {
        const escapedKey = String(key).replace(/'/g, "''");
        const escapedVal = String(val).replace(/'/g, "''");
        tasks.push(
          pl.CapacitorSQLite.execute({
            database: "cs_local",
            statements: "INSERT OR REPLACE INTO cs_kv (k, v) VALUES ('" + escapedKey + "', '" + escapedVal + "');"
          }).catch(function (err) {
            if (root.CS && root.CS.reportError) root.CS.reportError("cap-sqlite:set", err);
          })
        );
      }
      return Promise.all(tasks).then(function () {
        return true;
      });
    },
    removeStorageItem: function (key) {
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem(key);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("cap-storage:remove", e);
      }
      const pl = capPlugins();
      if (pl.Preferences && typeof pl.Preferences.remove === "function") {
        return pl.Preferences.remove({ key: key })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(true);
    },
    openDocument: function (opts) {
      if (!opts) return Promise.resolve(false);
      const pl = capPlugins();
      const isNativeDoc = /\.(dwg|dxf|docx?|pptx?|xlsx?)$/i.test(opts.fileName || opts.url || "");
      if (isNativeDoc && pl.FileOpener && typeof pl.FileOpener.open === "function") {
        return pl.FileOpener.open({ filePath: opts.downloadUrl || opts.url, openWithDefault: true })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      if (opts.previewUrl && root.CS_READER) {
        root.CS_READER.open(Object.assign({}, opts, { url: opts.previewUrl }));
        return Promise.resolve(true);
      }
      if (pl.Browser && typeof pl.Browser.open === "function" && opts.url) {
        return pl.Browser.open({ url: opts.url })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(false);
    },
    syncStatusBar: function (theme) {
      const pl = capPlugins();
      if (!pl.StatusBar) return Promise.resolve(false);
      const isDark = theme === "dark";
      const jobs = [];
      if (typeof pl.StatusBar.setStyle === "function") {
        jobs.push(
          pl.StatusBar.setStyle({ style: isDark ? "DARK" : "LIGHT" }).catch(function (err) {
            if (root.CS && root.CS.reportError) root.CS.reportError("cap-statusbar:style", err);
          })
        );
      }
      if (typeof pl.StatusBar.setBackgroundColor === "function") {
        jobs.push(
          pl.StatusBar.setBackgroundColor({ color: isDark ? "#12191c" : "#faf7f2" }).catch(function (err) {
            if (root.CS && root.CS.reportError) root.CS.reportError("cap-statusbar:bg", err);
          })
        );
      }
      return Promise.all(jobs).then(function () {
        return true;
      });
    },
    haptic: function (kind) {
      const pl = capPlugins();
      if (!pl.Haptics) return Promise.resolve(false);
      if (kind === "success" && typeof pl.Haptics.notification === "function") {
        return pl.Haptics.notification({ type: "SUCCESS" })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      if (typeof pl.Haptics.impact === "function") {
        return pl.Haptics.impact({ style: kind === "medium" ? "MEDIUM" : "LIGHT" })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(false);
    },
    registerBackButton: function (handler) {
      const pl = capPlugins();
      if (pl.App && typeof pl.App.addListener === "function") {
        pl.App.addListener("backButton", function (ev) {
          const handled = typeof handler === "function" ? handler(ev) : false;
          if (!handled && !ev.canGoBack && typeof pl.App.exitApp === "function") {
            pl.App.exitApp();
          }
        });
        return true;
      }
      return false;
    },
    scheduleReminder: function (opts) {
      const pl = capPlugins();
      if (!pl.LocalNotifications || typeof pl.LocalNotifications.schedule !== "function") {
        return Promise.resolve(false);
      }
      const fireAt = opts && opts.at ? new Date(opts.at) : new Date(Date.now() + 60000);
      return pl.LocalNotifications.schedule({
        notifications: [
          {
            id: Number((opts && opts.id) || 1),
            title: (opts && opts.title) || "Chaitanya Saraswati Study Reminder",
            body: (opts && opts.body) || "Time for a 25-minute R26 focus session.",
            schedule: { at: fireAt }
          }
        ]
      })
        .then(function () {
          return true;
        })
        .catch(function () {
          return false;
        });
    },
    updateTrayPomodoro: function () {
      return Promise.resolve(false);
    }
  };

  root.__CS_CAPACITOR_ADAPTER__ = CapacitorAdapter;
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
  function tauriObj() {
    return root.__TAURI__ || null;
  }

  const TauriAdapter = {
    name: "tauri",
    getStorageItem: function (key) {
      const t = tauriObj();
      if (t && t.core && typeof t.core.invoke === "function") {
        return t.core.invoke("read_app_kv", { key: key }).catch(function () {
          try {
            return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
          } catch {
            return null;
          }
        });
      }
      try {
        return Promise.resolve(typeof localStorage !== "undefined" ? localStorage.getItem(key) : null);
      } catch {
        return Promise.resolve(null);
      }
    },
    setStorageItem: function (key, val) {
      try {
        if (typeof localStorage !== "undefined") localStorage.setItem(key, val);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("tauri-storage:set", e);
      }
      const t = tauriObj();
      if (t && t.core && typeof t.core.invoke === "function") {
        return t.core
          .invoke("write_app_kv_backup", { key: key, value: String(val) })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(true);
    },
    removeStorageItem: function (key) {
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem(key);
      } catch (e) {
        if (root.CS && root.CS.reportError) root.CS.reportError("tauri-storage:remove", e);
      }
      const t = tauriObj();
      if (t && t.core && typeof t.core.invoke === "function") {
        return t.core
          .invoke("remove_app_kv", { key: key })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(true);
    },
    openDocument: function (opts) {
      if (!opts) return Promise.resolve(false);
      const t = tauriObj();
      const target = opts.downloadUrl || opts.url;
      const isNativeDoc = /\.(dwg|dxf|docx?|pptx?|xlsx?)$/i.test(opts.fileName || target || "");
      if (isNativeDoc && t && t.opener && typeof t.opener.openPath === "function") {
        return t.opener
          .openPath(target)
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      if (isNativeDoc && t && t.core && typeof t.core.invoke === "function") {
        return t.core
          .invoke("open_native_asset", { relPath: target })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      if (opts.previewUrl && root.CS_READER) {
        root.CS_READER.open(Object.assign({}, opts, { url: opts.previewUrl }));
        return Promise.resolve(true);
      }
      return Promise.resolve(false);
    },
    syncStatusBar: function () {
      return Promise.resolve(true);
    },
    haptic: function () {
      return Promise.resolve(false);
    },
    registerBackButton: function () {
      return false;
    },
    scheduleReminder: function (opts) {
      const t = tauriObj();
      if (t && t.notification && typeof t.notification.sendNotification === "function") {
        try {
          t.notification.sendNotification({
            title: (opts && opts.title) || "Chaitanya Saraswati",
            body: (opts && opts.body) || "Time for your next R26 study sprint."
          });
          return Promise.resolve(true);
        } catch (e) {
          if (root.CS && root.CS.reportError) root.CS.reportError("tauri-notify:send", e);
          return Promise.resolve(false);
        }
      }
      return Promise.resolve(false);
    },
    updateTrayPomodoro: function (state) {
      const t = tauriObj();
      if (t && t.core && typeof t.core.invoke === "function") {
        return t.core
          .invoke("update_pomodoro_tray", {
            label: (state && state.label) || "25:00",
            course: (state && state.course) || "R26",
            running: !!(state && state.running)
          })
          .then(function () {
            return true;
          })
          .catch(function () {
            return false;
          });
      }
      return Promise.resolve(false);
    }
  };

  root.__CS_TAURI_ADAPTER__ = TauriAdapter;
})(typeof window !== "undefined" ? window : globalThis);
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
