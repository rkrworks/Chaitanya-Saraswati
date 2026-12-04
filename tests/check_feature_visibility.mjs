import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INVENTORY = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "feature-inventory.json"), "utf8"));

function findBrowser() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No Chromium/Chrome binary found. Set CHROME_BIN.");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json"
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || "CDP error"));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || "JS evaluation exception");
    }
    return res.result ? res.result.value : undefined;
  }
  close() {
    try {
      this.ws.close();
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
  }
}

async function waitFor(fn, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error("Timed out waiting for visibility condition");
}

async function run() {
  const chrome = findBrowser();
  const { server, port } = await startServer();
  const baseUrl = "http://127.0.0.1:" + port + "/";
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-vis-"));
  const proc = spawn(
    chrome,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      "--user-data-dir=" + userDataDir,
      "about:blank"
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let cdpPort = null;
  const stderrChunks = [];
  proc.stderr.on("data", (buf) => {
    const s = String(buf);
    stderrChunks.push(s);
    const m = s.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (m) cdpPort = Number(m[1]);
  });

  await waitFor(() => {
    if (cdpPort) return cdpPort;
    const pf = path.join(userDataDir, "DevToolsActivePort");
    if (fs.existsSync(pf)) {
      const lines = fs.readFileSync(pf, "utf8").trim().split(/\r?\n/);
      if (lines[0] && /^\d+$/.test(lines[0])) {
        cdpPort = Number(lines[0]);
        return cdpPort;
      }
    }
    return null;
  }, 25000).catch((e) => {
    throw new Error(e.message + " (stderr=" + stderrChunks.join("") + ")");
  });

  const targets = await (await fetch("http://127.0.0.1:" + cdpPort + "/json/list")).json();
  const tab = targets.find((t) => t.type === "page") || targets[0];
  const cdp = new CDPClient(tab.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  const errors = [];
  const viewports = [
    { name: "mobile-390", width: 390, height: 844, key: "selectorMobile" },
    { name: "desktop-1440", width: 1440, height: 900, key: "selectorDesktop" }
  ];

  const byPage = new Map();
  for (const f of INVENTORY.features) {
    if (!byPage.has(f.page)) byPage.set(f.page, []);
    byPage.get(f.page).push(f);
  }

  for (const vp of viewports) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 1,
      mobile: vp.width < 600
    });

    for (const [pagePath, items] of byPage.entries()) {
      console.log("[" + vp.name + "] checking " + pagePath + " (" + items.length + " features)...");
      if (process.env.DEBUG) console.log(" -> navigated, waiting ready...");
      await cdp.send("Page.navigate", { url: baseUrl + pagePath });
      await waitFor(async () => {
        return await cdp.eval("document.readyState === 'complete' && !!(window.CS && window.CSFeatures)");
      });
      if (process.env.DEBUG) console.log(" -> ready!");

      const hash = pagePath.includes("#") ? pagePath.split("#")[1] : "";
      if (hash) {
        await cdp.eval("window.location.hash = " + JSON.stringify("#" + hash) + "; true");
      }

      for (const feat of items) {
        if (process.env.DEBUG) console.log("   -> feat " + feat.id);
        const sel = feat[vp.key];
        try {
          await waitFor(async () => {
            return await cdp.eval(`(function(){
              var els = document.querySelectorAll(${JSON.stringify(sel)});
              for (var i = 0; i < els.length; i++) {
                var el = els[i];
                var r = el.getBoundingClientRect();
                var st = getComputedStyle(el);
                if (st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.disabled) {
                  return true;
                }
              }
              return false;
            })()`);
          }, 2500);
        } catch {
          errors.push(vp.name + " · " + feat.id + " (" + pagePath + " -> " + sel + "): not visible/enabled");
        }
      }
    }
  }

  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });
  await cdp.send("Page.navigate", { url: baseUrl + "index.html" });
  await waitFor(
    async () => await cdp.eval("document.readyState === 'complete' && !!document.getElementById('cmdkTrigger')")
  );

  await cdp.eval("document.getElementById('cmdkTrigger').click(); true");
  await waitFor(async () => await cdp.eval("!!document.getElementById('cmdkInput')"));

  for (const feat of INVENTORY.features) {
    await cdp.eval(`(function(){
      var inp = document.getElementById('cmdkInput');
      inp.value = ${JSON.stringify(feat.commandQuery)};
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    const found = await waitFor(async () => {
      return await cdp.eval("document.querySelectorAll('#cmdkResults .cmdk-item').length > 0");
    }, 1500).catch(() => false);
    if (!found) {
      errors.push("command-palette · " + feat.id + " query='" + feat.commandQuery + "' returned 0 hits");
    }
  }

  cdp.close();
  proc.kill("SIGKILL");
  if (server.closeAllConnections) server.closeAllConnections();
  server.close();
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  } catch (err) {
    if (err && process.env.DEBUG) console.warn(err);
  }

  if (errors.length) {
    console.error("Feature visibility failures (" + errors.length + "):\n" + errors.join("\n"));
    process.exit(1);
  }
  console.log(
    "Feature visibility & Command Palette check passed across " +
      INVENTORY.features.length +
      " features at 390px and 1440px."
  );
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
