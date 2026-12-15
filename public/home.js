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
  requests: [19,33,52,9,50,27,12]
};
const metrics = document.querySelector(".metrics");
const buttons = [...metrics.querySelectorAll("button")];
const points = document.querySelector(".points");
const value = document.querySelector(".metric-value");
function draw(metric) {
  const data = series[metric];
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
