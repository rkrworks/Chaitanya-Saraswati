(function (root) {
  const registry = [];
  const mounted = {};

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
      const idx = registry.findIndex(function (x) { return x.id === def.id; });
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
      const page = (ctx && ctx.page) || (typeof document !== "undefined" && document.body && document.body.getAttribute("data-page")) || "";
      const sorted = registry.slice().sort(function (a, b) { return a.priority - b.priority; });
      const results = [];
      sorted.forEach(function (f) {
        const matchPlatform = f.platforms.indexOf("all") !== -1 || f.platforms.indexOf(env.runtime) !== -1 || f.platforms.indexOf(env.os) !== -1;
        const matchPage = f.pages.indexOf("all") !== -1 || f.pages.indexOf(page) !== -1;
        if (!matchPlatform || !matchPage) return;
        try {
          const out = f.mount(Object.assign({ platform: env.runtime, os: env.os, page: page }, ctx || {}));
          mounted[f.id] = { feature: f, instance: out };
          results.push(f.id);
        } catch (err) {}
      });
      return results;
    },
    teardownAll: function () {
      Object.keys(mounted).forEach(function (id) {
        const rec = mounted[id];
        if (rec && rec.feature && rec.feature.teardown) {
          try { rec.feature.teardown(rec.instance); } catch (e) {}
        }
        delete mounted[id];
      });
    },
    list: function () {
      return registry.map(function (f) {
        return { id: f.id, title: f.title, platforms: f.platforms.slice(), pages: f.pages.slice(), mounted: !!mounted[f.id] };
      });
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
