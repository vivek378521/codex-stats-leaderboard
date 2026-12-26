"use strict";

const film = document.querySelector("#film");
const video = film.querySelector("video");
const jumps = [...film.querySelectorAll("[data-seek]")];
function openFilm(autoplay) {
  film.showModal();
  if (autoplay) video.play().catch(() => video.focus());
}
document.querySelector("[data-film]").addEventListener("click", event => {
  if (!film.showModal) return;
  event.preventDefault();
  openFilm(true);
});
if (location.hash === "#walkthrough" && film.showModal) openFilm(false);
film.querySelector(".film-bar button").addEventListener("click", () => film.close());
film.addEventListener("close", () => video.pause());
film.addEventListener("click", event => {
  if (event.target !== film) return;
  const {left,right,top,bottom} = film.getBoundingClientRect();
  if (event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom) film.close();
});
for (const button of jumps) {
  button.addEventListener("click", () => {
    video.currentTime = Number(button.dataset.seek);
    video.play().catch(() => video.focus());
  });
}
video.addEventListener("timeupdate", () => {
  const current = jumps.findLast(button => Number(button.dataset.seek)<=video.currentTime);
  for (const button of jumps) button.setAttribute("aria-pressed", String(button === current));
});

// Same fictional week as the standalone demo. The chart is usable with a
// pointer, a touch screen or keyboard focus and makes no network requests.
const series = {
  tokens: [96000,176000,296000,48000,288000,192000,72000],
  cost: [.2888,.5493,.8814,.1512,.863,.598,.2166],
  sessions: [3,2,3,1,4,2,3],
  requests: [19,33,52,9,50,27,12]
};
const tourSwitch = document.querySelector(".tour-switch");
const views = tourSwitch.querySelectorAll("button");
for (const view of views) {
  view.addEventListener("click", () => {
    for (const button of views) {
      button.setAttribute("aria-pressed", String(button === view));
      document.getElementById(button.getAttribute("aria-controls")).hidden = button !== view;
    }
  });
}

const detail = document.querySelector(".day-detail");
const bars = document.querySelector(".day-bars");
const peak = Math.max(...series.tokens);
function selectDay(index) {
  const count = series.sessions[index];
  detail.querySelector("span").textContent = "April " + (17 + index);
  detail.querySelector("strong").textContent = series.tokens[index].toLocaleString("en-US") + " tokens";
  detail.querySelector("small").textContent = count + (count === 1 ? " session" : " sessions")
    + " · " + series.requests[index] + " requests · $" + series.cost[index].toFixed(2) + " est.";
  for (const bar of bars.children) {
    bar.setAttribute("aria-pressed", String(bar === bars.children[index]));
    bar.tabIndex = bar === bars.children[index] ? 0 : -1;
  }
}
series.tokens.forEach((tokens, i) => {
  const bar = document.createElement("button");
  bar.style.setProperty("--height", (tokens / peak * 100) + "%");
  bar.textContent = 17 + i;
  bar.setAttribute("aria-label", "April " + (17 + i) + ", " + tokens.toLocaleString("en-US") + " tokens");
  bar.addEventListener("click", () => selectDay(i));
  bar.addEventListener("keydown", event => {
    const last = series.tokens.length - 1;
    const next = {ArrowLeft:Math.max(0,i-1), ArrowRight:Math.min(last,i+1), Home:0, End:last}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectDay(next);
    bars.children[next].focus();
  });
  bars.append(bar);
});
selectDay(series.tokens.indexOf(peak));
tourSwitch.previousElementSibling.hidden = true;
tourSwitch.hidden = false;

const metrics = document.querySelector(".metrics");
const buttons = [...metrics.querySelectorAll("button")];
const points = document.querySelector(".points");
const value = document.querySelector(".metric-value");
function draw(metric) {
  const data = series[metric];
  document.querySelector(".usage h3 a").href = "./demo#" + (metric === "tokens" ? "usage" : metric);
  const format = n => metric === "cost" ? "$"+n.toFixed(2) : n.toLocaleString("en-US");
  const y = data.map(n=>120-108*n/Math.max(...data));
  const path = y.map((v,i)=> (i ? "L":"M")+(i*100)+" "+v).join(" ");
  document.querySelector("[data-curve]").setAttribute("d",path);
  document.querySelector("[data-area]").setAttribute("d",path+"V130H0Z");
  for (const button of buttons) button.setAttribute("aria-pressed",String(metric===button.dataset.metric));
  const show = i => {
    value.querySelector("strong").textContent = format(i===null ? data.reduce((a,b)=>a+b,0) : data[i]);
    value.querySelector("span").textContent = i===null ? "Apr 17 – 23" : "Apr "+(17+i);
  };
  points.replaceChildren(...data.map((v,i)=>{
    const point = document.createElement("button");
    point.setAttribute("aria-label","April "+(17+i)+", "+format(v)+" "+metric);
    point.style.left = (i/6*100)+"%";
    point.style.top = (y[i]/130*100)+"%";
    for (const event of ["pointerenter","focus","click"]) point.addEventListener(event,()=>show(i));
    for (const event of ["pointerleave","blur"]) point.addEventListener(event,()=>show(null));
    return point;
  }));
  show(null);
}
for (const button of buttons) button.addEventListener("click",()=>draw(button.dataset.metric));
metrics.hidden = false;
draw("tokens");

// Keep the selected view link usable without loading a multi-megabyte report.
const quickToggle = document.querySelector(".quick-toggle");
const quickPanel = document.querySelector("#quick-install");
document.querySelector("#quick-command").textContent = document.querySelector("#cmd-run").textContent;
quickToggle.hidden = false;
quickToggle.addEventListener("click", () => {
  quickPanel.hidden = !quickPanel.hidden;
  quickToggle.setAttribute("aria-expanded", String(!quickPanel.hidden));
});
quickPanel.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    quickToggle.click();
    quickToggle.focus();
  }
});

const screens = {
  canvas: ["Open Agent Canvas", "Agent Canvas showing connected sessions in a sample project"],
  comms: ["Try Comms", "Codex and OpenCode sharing a task in a fictional Comms room"],
  board: ["Try the Board", "Board grouping fictional agents by status, including one waiting for input"],
  workspace: ["Explore Projects", "Project history with a breakdown of costs by model"],
  timeline: ["Explore Analytics", "Analytics with fictional daily usage and a request timeline"],
  home: ["Explore Overview", "Daily usage summary, estimated cost and token chart"]
};
const picker = document.querySelector(".view-picker");
const screenLink = document.querySelector("#screen-link");
const screenImage = screenLink.querySelector("img");
picker.addEventListener("click", event => {
  const button = event.target.closest("button[data-screen]");
  if (!button) return;
  const key = button.dataset.screen;
  for (const item of picker.querySelectorAll("button")) {
    item.setAttribute("aria-pressed",String(item === button));
  }
  screenLink.href = "./demo#" + key;
  screenImage.src = "./assets/preview-" + key + ".jpg";
  screenImage.alt = screens[key][1];
  screenLink.querySelector("strong").textContent = screens[key][0] + " ↗";
});
