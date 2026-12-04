import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function assert(cond, msg) {
  if (!cond) throw new Error("Assertion failed: " + msg);
}

function makeSandbox(extraGlobals = {}) {
  const memStore = new Map();
  const calls = {
    prefSet: [],
    sqliteExec: [],
    statusBar: [],
    haptic: [],
    fileOpen: [],
    capNotify: [],
    tauriInvoke: [],
    tauriOpenPath: [],
    tauriNotify: [],
    backHandlers: []
  };

  const ctx = {
    window: null,
    globalThis: null,
    localStorage: {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => memStore.set(k, String(v)),
      removeItem: (k) => memStore.delete(k)
    },
    navigator: extraGlobals.navigator || { userAgent: "Mozilla/5.0 (X11; Linux x86_64)", platform: "Linux x86_64" },
    document: {
      body: { getAttribute: () => "home" },
      createElement: () => ({ click: () => {}, setAttribute: () => {} })
    },
    Date,
    Promise,
    Object,
    Array,
    Number,
    String,
    Math,
    ...extraGlobals
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  for (const rel of [
    "packages/platform-bridge/adapters/web.js",
    "packages/platform-bridge/adapters/capacitor.js",
    "packages/platform-bridge/adapters/tauri.js",
    "packages/platform-bridge/platform-bridge.js",
    "js/feature-registry.js"
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInNewContext(src, ctx);
  }
  return { ctx, memStore, calls };
}

async function runTests() {
  {
    const { ctx } = makeSandbox();
    assert(ctx.CSPlatform.getRuntime() === "web", "Default runtime must be web");
    assert(ctx.CSPlatform.shortcutLabel("k") === "Ctrl+K", "Linux/Web shortcut must use Ctrl+K");
    await ctx.CSPlatform.storage.setItem("cs_test", "val1");
    assert((await ctx.CSPlatform.storage.getItem("cs_test")) === "val1", "Web storage round-trip failed");
  }

  {
    const log = { prefs: {}, haptics: [], status: [], opened: [], back: 0, notify: [] };
    const { ctx } = makeSandbox({
      navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "iPhone" },
      Capacitor: {
        isNativePlatform: () => true,
        getPlatform: () => "ios",
        Plugins: {
          Preferences: {
            get: async ({ key }) => ({ value: log.prefs[key] ?? null }),
            set: async ({ key, value }) => {
              log.prefs[key] = value;
            },
            remove: async ({ key }) => {
              delete log.prefs[key];
            }
          },
          CapacitorSQLite: { execute: async () => ({}) },
          StatusBar: {
            setStyle: async (s) => {
              log.status.push(s.style);
            },
            setBackgroundColor: async (c) => {
              log.status.push(c.color);
            }
          },
          Haptics: {
            impact: async (o) => {
              log.haptics.push(o.style);
            }
          },
          FileOpener: {
            open: async (o) => {
              log.opened.push(o.filePath);
            }
          },
          App: {
            addListener: () => {
              log.back++;
            }
          },
          LocalNotifications: {
            schedule: async (o) => {
              log.notify.push(o.notifications[0].title);
            }
          }
        }
      }
    });
    assert(ctx.CSPlatform.getRuntime() === "capacitor", "Capacitor runtime detection failed");
    assert(ctx.CSPlatform.getOS() === "ios", "iOS detection failed");
    assert(ctx.CSPlatform.shortcutLabel("K") === "\u2318K", "iOS/macOS shortcut must use Command symbol");
    await ctx.CSPlatform.storage.setItem("k1", "v1");
    assert((await ctx.CSPlatform.storage.getItem("k1")) === "v1", "Capacitor Preferences get/set failed");
    await ctx.CSPlatform.syncStatusBar("dark");
    assert(log.status.includes("DARK") && log.status.includes("#12191c"), "Capacitor StatusBar dark sync failed");
    await ctx.CSPlatform.haptic("medium");
    assert(log.haptics.includes("MEDIUM"), "Capacitor Haptics failed");
    await ctx.CSPlatform.openDocument({ url: "../materials/26MEC02/Gear.dwg", fileName: "Gear.dwg" });
    assert(log.opened[0].endsWith("Gear.dwg"), "Capacitor FileOpener CAD document open failed");
    assert(
      ctx.CSPlatform.registerBackButton(() => true) === true && log.back === 1,
      "Capacitor backButton listener failed"
    );
    await ctx.CSPlatform.scheduleReminder({ id: 2, title: "Revise Unit 1" });
    assert(log.notify[0] === "Revise Unit 1", "Capacitor LocalNotifications failed");
  }

  {
    const tauriLog = { kv: {}, invoked: [], opened: [], notified: [] };
    const { ctx } = makeSandbox({
      navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", platform: "MacIntel" },
      __TAURI__: {
        core: {
          invoke: async (cmd, args) => {
            tauriLog.invoked.push({ cmd, args });
            if (cmd === "write_app_kv_backup") tauriLog.kv[args.key] = args.value;
            if (cmd === "read_app_kv") return tauriLog.kv[args.key] ?? null;
            return true;
          }
        },
        opener: {
          openPath: async (p) => {
            tauriLog.opened.push(p);
          }
        },
        notification: {
          sendNotification: (n) => {
            tauriLog.notified.push(n.title);
          }
        }
      }
    });
    assert(ctx.CSPlatform.getRuntime() === "tauri", "Tauri runtime detection failed");
    assert(ctx.CSPlatform.getOS() === "macos", "macOS OS detection failed");
    assert(ctx.CSPlatform.shortcutLabel("k") === "\u2318K", "macOS Cmd shortcut label failed");
    await ctx.CSPlatform.storage.setItem("cs_progress_v1", '{"ok":true}');
    assert(
      (await ctx.CSPlatform.storage.getItem("cs_progress_v1")) === '{"ok":true}',
      "Tauri KV backup read/write failed"
    );
    await ctx.CSPlatform.openDocument({ url: "../materials/26MEC02/Projection.dwg", fileName: "Projection.dwg" });
    assert(tauriLog.opened[0].endsWith("Projection.dwg"), "Tauri opener failed for .dwg CAD file");
    await ctx.CSPlatform.updateTrayPomodoro({ running: true, label: "24:59", course: "26CSC01" });
    assert(
      tauriLog.invoked.some((x) => x.cmd === "update_pomodoro_tray" && x.args.course === "26CSC01"),
      "Tauri tray Pomodoro IPC failed"
    );
    await ctx.CSPlatform.scheduleReminder({ title: "Tauri Sprint Complete" });
    assert(tauriLog.notified[0] === "Tauri Sprint Complete", "Tauri notification failed");
  }

  {
    const { ctx } = makeSandbox();
    const order = [];
    ctx.CSFeatures.register({
      id: "feat-low",
      title: "Second",
      platforms: ["all"],
      priority: 20,
      mount: () => {
        order.push("second");
        return { ok: 1 };
      },
      teardown: () => {
        order.push("bye");
      }
    });
    ctx.CSFeatures.register({
      id: "feat-high",
      title: "First",
      platforms: ["web"],
      priority: 10,
      mount: () => {
        order.push("first");
      }
    });
    ctx.CSFeatures.register({
      id: "feat-mobile-only",
      title: "Skipped",
      platforms: ["ios", "android"],
      priority: 5,
      mount: () => {
        order.push("mobile");
      }
    });
    const mounted = ctx.CSFeatures.mountAll({ page: "home" });
    assert(mounted.join(",") === "feat-high,feat-low", `Expected feat-high,feat-low, got ${mounted.join(",")}`);
    assert(order.join(",") === "first,second", `Priority order mismatch: ${order.join(",")}`);
    assert(
      ctx.CSFeatures.isMounted("feat-high") && !ctx.CSFeatures.isMounted("feat-mobile-only"),
      "Platform filter failed"
    );
    ctx.CSFeatures.teardownAll();
    assert(order[order.length - 1] === "bye" && !ctx.CSFeatures.isMounted("feat-low"), "CSFeatures teardownAll failed");
  }

  console.log(
    "Cross-platform CSPlatform bridge (Web, Capacitor iOS/Android, Tauri Desktop) & CSFeatures registry tests passed."
  );
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
