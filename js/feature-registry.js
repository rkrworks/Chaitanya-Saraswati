(function (root) {
  const registry = [];
  const mounted = {};
  const failures = [];

  function resolvePlatform() {
    if (root.CSPlatform) {
      return {
        os: root.CSPlatform.getOS(),
        runtime: root.CSPlatform.getRuntime()
      };
    }
    return { os: "web", runtime: "web" };
  }

  const CSFeatures = {
    register: function (def) {
      if (!def || !def.id || typeof def.mount !== "function") return false;
      const idx = registry.findIndex(function (x) {
        return x.id === def.id;
      });
      const clean = {
        id: String(def.id),
        title: String(def.title || def.id),
        platforms: Array.isArray(def.platforms) ? def.platforms.slice() : ["all"],
        pages: Array.isArray(def.pages) ? def.pages.slice() : ["all"],
        priority: typeof def.priority === "number" ? def.priority : 100,
        mount: def.mount,
        teardown: typeof def.teardown === "function" ? def.teardown : null
      };
      if (idx !== -1) registry[idx] = clean;
      else registry.push(clean);
      return true;
    },
    mountAll: function (ctx) {
      const env = resolvePlatform();
      const page =
        (ctx && ctx.page) ||
        (typeof document !== "undefined" && document.body && document.body.getAttribute("data-page")) ||
        "";
      const sorted = registry.slice().sort(function (a, b) {
        return a.priority - b.priority;
      });
      const results = [];
      sorted.forEach(function (f) {
        if (mounted[f.id] && !(ctx && ctx.remount)) return;
        const matchPlatform =
          f.platforms.indexOf("all") !== -1 ||
          f.platforms.indexOf(env.runtime) !== -1 ||
          f.platforms.indexOf(env.os) !== -1;
        const matchPage = f.pages.indexOf("all") !== -1 || f.pages.indexOf(page) !== -1;
        if (!matchPlatform || !matchPage) return;
        try {
          const out = f.mount(Object.assign({ platform: env.runtime, os: env.os, page: page }, ctx || {}));
          mounted[f.id] = { feature: f, instance: out };
          results.push(f.id);
        } catch (err) {
          const msg = err && err.message ? String(err.message) : String(err || "Mount failed");
          failures.push({
            id: f.id,
            title: f.title,
            message: msg,
            page: page,
            ts: new Date().toISOString()
          });
          if (failures.length > 50) failures.shift();
          if (root.CS && typeof root.CS.reportError === "function") {
            root.CS.reportError("feature:" + f.id, err);
          }
        }
      });
      return results;
    },
    teardownAll: function () {
      Object.keys(mounted).forEach(function (id) {
        const rec = mounted[id];
        if (rec && rec.feature && rec.feature.teardown) {
          try {
            rec.feature.teardown(rec.instance);
          } catch (e) {
            if (root.CS && typeof root.CS.reportError === "function") {
              root.CS.reportError("feature-teardown:" + id, e);
            }
          }
        }
        delete mounted[id];
      });
    },
    list: function () {
      return registry.map(function (f) {
        const fail =
          failures.find(function (x) {
            return x.id === f.id;
          }) || null;
        return {
          id: f.id,
          title: f.title,
          platforms: f.platforms.slice(),
          pages: f.pages.slice(),
          priority: f.priority,
          mounted: !!mounted[f.id],
          failure: fail
        };
      });
    },
    failures: function () {
      return failures.slice();
    },
    isMounted: function (id) {
      return !!mounted[id];
    }
  };

  root.CSFeatures = CSFeatures;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = CSFeatures;
  }
})(typeof window !== "undefined" ? window : globalThis);
