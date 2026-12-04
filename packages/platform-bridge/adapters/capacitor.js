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
