import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
  throw new Error("No Chromium/Chrome binary found");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function startServer() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
      fs.createReadStream(full).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => resolve({ server: s, port: s.address().port }));
  });
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", rej, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "eval error");
    return r.result ? r.result.value : undefined;
  }
  close() {
    this.ws.close();
  }
}

async function run() {
  const { server, port } = await startServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-conflict-"));
  const proc = spawn(
    findBrowser(),
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank"
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  try {
    const wsUrl = await new Promise((resolve, reject) => {
      proc.stderr.on("data", (d) => {
        const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) resolve(m[1]);
      });
      setTimeout(() => reject(new Error("Chrome start timeout")), 10000);
    });
    const targets = await (await fetch(`http://${new URL(wsUrl).host}/json/list`)).json();
    const client = new CDP(targets[0].webSocketDebuggerUrl);
    await client.connect();
    await client.send("Page.enable");
    await client.send("Page.navigate", { url: `http://127.0.0.1:${port}/index.html` });
    await new Promise((r) => setTimeout(r, 700));

    const testResult = await client.evalExpr(`(async function(){
      var local = {
        selectedBranch: "CSE",
        notes: { "26MTC01-U1": "Local derivative notes" },
        studentProfile: { name: "Ananya R", roll: "160126737001" }
      };
      var cloud = {
        selectedBranch: "IT",
        notes: { "26MTC01-U1": "Cloud Jacobian notes" },
        studentProfile: { name: "Ananya Rao", roll: "160126737001" }
      };
      var conflicts = window.CS_SYNC.detectConflicts(local, cloud);
      if (conflicts.length !== 3) return { err: "expected 3 conflicts, got " + conflicts.length };

      var resolved = null;
      var p = window.CS_SYNC.openConflictReview(local, cloud, conflicts, function(res){ resolved = res; });
      await new Promise(function(r){ setTimeout(r, 60); });
      var modal = document.getElementById("csConflictModal");
      var isOpen = !!(modal && modal.classList.contains("open"));

      modal.querySelector('input[name="cs_conflict_0"][value="both"]').checked = true;
      modal.querySelector('input[name="cs_conflict_1"][value="cloud"]').checked = true;
      modal.querySelector('input[name="cs_conflict_2"][value="local"]').checked = true;
      document.getElementById("csConflictApplyBtn").click();
      await p;

      return {
        isOpen: isOpen,
        branch: resolved.selectedBranch,
        name: resolved.studentProfile.name,
        noteHasLocal: resolved.notes["26MTC01-U1"].indexOf("Local derivative notes") !== -1,
        noteHasCloud: resolved.notes["26MTC01-U1"].indexOf("Cloud Jacobian notes") !== -1
      };
    })()`);

    assert.equal(testResult.isOpen, true, "Conflict review dialog must open");
    assert.equal(testResult.branch, "IT", "Cloud branch choice must apply");
    assert.equal(testResult.name, "Ananya R", "Local studentProfile choice must apply");
    assert.equal(testResult.noteHasLocal && testResult.noteHasCloud, true, "Keep both must preserve both note edits");

    const escResult = await client.evalExpr(`(async function(){
      var local = { notes: { "26PYC01-U1": "Local optics" } };
      var cloud = { notes: { "26PYC01-U1": "Cloud optics" } };
      var conflicts = window.CS_SYNC.detectConflicts(local, cloud);
      var p = window.CS_SYNC.openConflictReview(local, cloud, conflicts);
      await new Promise(function(r){ setTimeout(r, 50); });
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await p;
      var modal = document.getElementById("csConflictModal");
      return modal && !modal.classList.contains("open");
    })()`);
    assert.equal(escResult, true, "Escape key must close Sync Conflict Review dialog cleanly");

    client.close();
    console.log("Sync Conflict Review modal UI tests passed (Keep this device, Keep cloud, Keep both, Escape).");
  } finally {
    try {
      proc.kill("SIGKILL");
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
