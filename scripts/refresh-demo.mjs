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
const html = execFileSync(process.env.PYTHON || "python3", ["scripts/build_demo.py"], {
  cwd: checkout, encoding: "utf8", env: { ...process.env, PYTHONPATH: "src" }, maxBuffer: 20_000_000,
});
if (!html.includes('"mode":"demo"') || !html.includes("const canvasSnapshot =") || html.includes("data-canvas-mount data-live")) {
  throw Error("Expected a fictional Canvas snapshot from scripts/build_demo.py");
}
const sample = readFileSync(resolve(root, "scripts/canvas-sample.html"), "utf8");
writeFileSync(file, html.replace(/<\/body>\s*<\/html>\s*$/, end => sample + end));
sync("demo", image, true);
