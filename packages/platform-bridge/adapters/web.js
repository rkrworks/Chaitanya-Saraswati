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
