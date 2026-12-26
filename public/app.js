"use strict";

const CLI_LABELS = {
  codex: "Codex",
  opencode: "OpenCode",
  claude: "Claude Code",
  hermes: "Hermes",
  dsh: "DeepSeek Harness",
};

const rowsBody = document.querySelector("[data-rows]");
const statusLine = document.querySelector("[data-status]");
const emptyNote = document.querySelector("[data-empty]");
const countLine = document.querySelector("[data-count]");
const refreshButton = document.querySelector("[data-refresh]");
const totalEntries = document.querySelector("[data-total-entries]");
const totalTokens = document.querySelector("[data-total-tokens]");
const lastUpdated = document.querySelector("[data-last-updated]");

const numberFormat = new Intl.NumberFormat("en-US");

/* download/copy handled by site.js */

function formatTokens(value) {
  const tokens = Number(value) || 0;
  if (tokens >= 1_000_000_000) {
    return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  }
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(2)}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}K`;
  }
  return numberFormat.format(tokens);
}

function formatCost(value) {
  const cost = Number(value) || 0;
  if (cost >= 100) {
    return `$${numberFormat.format(Math.round(cost))}`;
  }
  return `$${cost.toFixed(2)}`;
}

function relativeTime(isoString) {
  const then = Date.parse(isoString);
  if (Number.isNaN(then)) {
    return "—";
  }
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(then).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function cell(row, text, className, label) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) {
    td.className = className;
  }
  // Read back as a label by the card layout on narrow screens.
  td.dataset.label = label;
  row.appendChild(td);
  return td;
}

function cliChips(clis) {
  const td = document.createElement("td");
  td.className = "col-clis";
  td.dataset.label = "CLIs";
  const wrap = document.createElement("div");
  wrap.className = "chips";
  const keys = Object.keys(clis ?? {}).filter(key => clis[key] > 0).sort();
  if (keys.length === 0) {
    wrap.textContent = "—";
  }
  for (const key of keys) {
    const label = CLI_LABELS[key] ?? key;
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.dataset.cli = key;
    chip.textContent = label;
    chip.title = `${label}: ${numberFormat.format(clis[key])} tokens`;
    chip.setAttribute("aria-label", chip.title);
    wrap.appendChild(chip);
  }
  td.appendChild(wrap);
  return td;
}

const search = document.querySelector("[data-search]");
const agent = document.querySelector("[data-agent]");
const prev = document.querySelector("[data-prev]");
const next = document.querySelector("[data-next]");
const reset = document.querySelector("[data-reset]");
const limit = 10;
let offset = 0;
let matches = 0;
let pending;
let timer;

function drawMix(byAgent, total) {
  const track = document.querySelector("[data-track]");
  const legend = document.querySelector("[data-legend]");
  const focusedAgent = legend.contains(document.activeElement) ? document.activeElement.dataset.cli : null;
  track.replaceChildren();
  legend.replaceChildren();
  for (const [key, tokens] of Object.entries(byAgent)) {
    const share = total ? tokens / total * 100 : 0;
    const bar = document.createElement("span");
    bar.dataset.cli = key;
    bar.style.width = share + "%";
    track.append(bar);
    const label = document.createElement("button");
    label.type = "button";
    label.dataset.cli = key;
    label.setAttribute("aria-pressed", String(agent.value === key));
    label.onclick = () => {
      agent.value = agent.value === key ? "" : key;
      filter();
    };
    label.textContent = `${CLI_LABELS[key] ?? key} ${share.toFixed(1)}%`;
    label.title = `${numberFormat.format(tokens)} tokens · Filter rankings`;
    legend.append(label);
    if (key === focusedAgent) label.focus({preventScroll:true});
  }
  if (!track.childElementCount) legend.textContent = "No agent data yet";
}

const benchmark = document.querySelector("[data-benchmark]");
const privateTotal = document.querySelector("#private-total");
const result = benchmark.querySelector("output");
let cutoffs;
function compareUsage() {
  const text = privateTotal.value.trim();
  result.textContent = "";
  if (!cutoffs || !text) return;
  const total = Number(text.replaceAll(",", ""));
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(text) || !Number.isSafeInteger(total)) {
    result.textContent = "Enter a whole number of tokens.";
    return;
  }
  const bands = [["p99","99th percentile"],["p90","90th percentile"],["p50","median"]];
  const match = bands.find(([key]) => total >= cutoffs[key]);
  result.textContent = match ? "At or above the " + match[1] + "." : "Below the median.";
}
privateTotal.addEventListener("input", compareUsage);
benchmark.addEventListener("toggle", () => {
  if (!benchmark.open) { privateTotal.value = ""; compareUsage(); }
});

function render(payload) {
  cutoffs = payload.thresholds;
  benchmark.hidden = !cutoffs;
  if (cutoffs) {
    for (const node of benchmark.querySelectorAll("[data-cut]")) {
      node.textContent = formatTokens(cutoffs[node.dataset.cut]);
      node.title = numberFormat.format(cutoffs[node.dataset.cut]);
    }
    compareUsage();
  }
  const {entries, total, totalTokens: tokens, newest, byAgent} = payload;
  matches = payload.matches;
  rowsBody.replaceChildren();
  for (const entry of entries) {
    const row = document.createElement("tr");
    row.dataset.rank = entry.rank;
    cell(row, `#${entry.rank}`, "col-rank", "Rank");
    cell(row, entry.username, "col-name", "Name");
    const amount = cell(row, formatTokens(entry.totalTokens), "col-num col-tokens", "Tokens");
    amount.title = numberFormat.format(entry.totalTokens);
    row.appendChild(cliChips(entry.clis));
    cell(row, numberFormat.format(entry.requests), "col-num col-extra", "Requests");
    cell(row, numberFormat.format(entry.sessions), "col-num col-extra", "Sessions");
    cell(row, formatCost(entry.costUsd), "col-num col-cost", "Est. cost");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Share";
    button.setAttribute("aria-label", "Share rank card for " + entry.username);
    button.setAttribute("aria-haspopup", "dialog");
    button.onclick = () => rankCard.show(entry,total);
    cell(row, "", "col-share", "Card").append(button);
    rowsBody.appendChild(row);
  }
  emptyNote.hidden = entries.length > 0;
  emptyNote.textContent = total ? "No matching names or agents. Try clearing your filters." : "No submissions yet. Be the first.";
  countLine.textContent = matches ? `${offset+1}–${offset+entries.length} of ${numberFormat.format(matches)}` : "0 results";
  totalEntries.textContent = numberFormat.format(total);
  totalTokens.textContent = formatTokens(tokens);
  totalTokens.title = numberFormat.format(tokens);
  lastUpdated.textContent = newest ? relativeTime(newest) : "—";
  drawMix(byAgent, tokens);
  statusLine.textContent = search.value.trim() || agent.value
    ? countLine.textContent + " · Global ranks"
    : "Ranked by all-time tokens";
}

async function load(target = offset, pageChange = false) {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  statusLine.textContent = "Updating…";
  refreshButton.disabled = next.disabled = prev.disabled = true;
  try {
    const params = new URLSearchParams({limit, offset:target, q:search.value.trim(), agent:agent.value});
    const response = await fetch("/api/leaderboard?" + params, {cache:"no-store", signal:request.signal});
    const payload = await response.json();
    if (!response.ok || !payload.ok) throw new Error(payload.error || "Please try again.");
    if (request.signal.aborted) return;
    if (target && !payload.entries.length) return load(0, pageChange);
    document.querySelector("[data-json-view]").href = "/api/leaderboard?" + params;
    document.querySelector("[data-agent-view]").href = "/agents?" + params + "#api";
    offset = target;
    render(payload);
    if (pageChange) {
      const heading = document.querySelector("#board-title");
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:"start"});
    }
  } catch (error) {
    if (!request.signal.aborted) statusLine.textContent = "Could not update. " + error.message;
  } finally {
    if (request === pending) {
      pending = null;
      refreshButton.disabled = false;
      prev.disabled = offset === 0;
      next.disabled = offset + limit >= matches;
    }
  }
}

function filter(delay = 0) {
  clearTimeout(timer);
  pending?.abort();
  offset = 0;
  reset.hidden = !search.value && !agent.value;
  timer = setTimeout(() => load(0), delay);
}
search.addEventListener("input", () => filter(200));
agent.addEventListener("change", () => filter());
reset.onclick = () => { search.value = agent.value = ""; filter(); search.focus(); };
refreshButton.onclick = () => load();
prev.onclick = () => load(Math.max(0,offset-limit), true);
next.onclick = () => load(offset+limit, true);
const params = new URLSearchParams(location.search);
search.value = (params.get("q") || "").slice(0,64);
if (Object.hasOwn(CLI_LABELS,params.get("agent"))) agent.value = params.get("agent");
const initialPage = Number(params.get("page"));
if (Number.isSafeInteger(initialPage * limit) && Number.isInteger(initialPage) && initialPage > 0)
  offset = (initialPage-1)*limit;
reset.hidden = !search.value && !agent.value;
const copyView = document.querySelector("[data-copy-view]");
let copyTimer;
copyView.onclick = async () => {
  const url = new URL(location.pathname,location.origin);
  if (search.value.trim()) url.searchParams.set("q",search.value.trim());
  if (agent.value) url.searchParams.set("agent",agent.value);
  if (offset) url.searchParams.set("page",String(1+offset/limit));
  try {
    await navigator.clipboard.writeText(url.href);
    copyView.textContent = "Link copied";
  } catch {
    window.prompt("Copy this leaderboard link",url.href);
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {copyView.textContent = "Copy view link";},2000);
};
load();
setInterval(() => { if (!document.hidden && !pending && !rankCard.open && !rowsBody.contains(document.activeElement)) load(); }, 30000);
