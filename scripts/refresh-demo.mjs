// Build exclusively from the sibling project's fictional fixtures.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sync } from "./social.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const checkout = process.env.CODEX_STATS_CHECKOUT || resolve(root, "../codex_stats");
const file = resolve(root, "public/demo.html");
const image = readFileSync(file, "utf8").match(/assets\/(share-demo-[a-f0-9]+\.png)/)[1];
// Avoid splitlines() on the embedded terminal library. It contains literal control characters.
const html = execFileSync(process.env.PYTHON || "python3", ["-c", "from scripts.build_demo import build_demo; print(build_demo())"], {
  cwd: checkout, encoding: "utf8", env: { ...process.env, PYTHONPATH: "src" }, maxBuffer: 20_000_000,
});
if (!html.includes('"mode":"demo"') || !html.includes("const canvasSnapshot =") || html.includes("data-canvas-mount data-live")) {
  throw Error("Expected a fictional Canvas snapshot from scripts/build_demo.py");
}
const sample = ["comms-sample.html", "canvas-sample.html"].map(name => readFileSync(resolve(root, "scripts", name), "utf8")).join("\n");
const wordmark = '<div class="wordmark"><span aria-hidden="true"></span>codex-stats</div>';
if (!html.includes(wordmark)) throw Error("Missing demo header for home link");
// The public demo has no local terminal worker. Use the offline controller
// and give the timeline deterministic request times from the fictional spans.
const payload = html.match(/const canvasSnapshot = (.+);/);
if (!payload) throw Error("Missing demo session data");
const snapshot = JSON.parse(payload[1]);
snapshot.mode = "snapshot";
for (const session of snapshot.sessions) {
  const start = Date.parse(session.created_at);
  const duration = Date.parse(session.updated_at) - start;
  session.request_times = Array.from({length: session.requests}, (_,i) =>
    Math.floor((start + duration * i / session.requests) / 1000));
  if (session.source === "codex") {
    session.context_used = Math.min(128000, session.input_tokens);
    session.context_limit = 128000;
  }
}
const report = html.replace(payload[0], () => "const canvasSnapshot = "+JSON.stringify(snapshot).replaceAll("<","\\u003c")+";");
// Select the initial route before React mounts so a saved view cannot mask a deep link.
const start = "setActiveView(initialView);";
if (!report.includes(start)) throw Error("Missing dashboard entry point");
const routed = report.replace(start, `
    const demoRoute = location.hash.slice(1);
    const agentRoute = ["canvas","comms","list","board","waiting","offline","parent","story"].includes(demoRoute);
    if (agentRoute) {
      try { localStorage.setItem("stats.mode",({board:"Board",list:"List"})[demoRoute] || "Canvas"); } catch {}
    }
    setActiveView(agentRoute ? "canvas" : demoRoute==="workspace" ? "projects" :
      ["timeline","graphs","insights"].includes(demoRoute) ? "visual" : demoRoute==="stats" ? "stats" : "summary");`);
const linked = routed.replace(wordmark, '<a class="wordmark demo-home" href="./" aria-label="Back to codex-stats home"><span aria-hidden="true"></span>codex-stats <small>← Home</small></a>');
const discoverable = linked.replace("</head>", `
  <link rel="help" type="text/plain" href="/llms.txt" title="Documentation for AI agents">
  <link rel="service-desc" type="application/vnd.oai.openapi+json" href="/openapi.json">
  <link rel="service-doc" type="text/html" href="/agents">
</head>`);
const output = discoverable.replace(/<\/body>\s*<\/html>\s*$/, end => sample + end);
writeFileSync(file, output.replace(/[ \t]+(?=\n)/g,"").trimEnd()+"\n");
sync("demo", image, true);
const home = readFileSync(resolve(root,"public/index.html"),"utf8");
sync("home", home.match(/assets\/(share-home-[a-f0-9]+\.png)/)[1], true);
