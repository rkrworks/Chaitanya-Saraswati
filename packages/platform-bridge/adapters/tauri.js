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
