"use strict";

// Copy buttons for install commands (works for any [data-copy-target]).
async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const scratch = document.createElement("textarea");
  scratch.value = text;
  scratch.setAttribute("readonly", "");
  scratch.style.position = "fixed";
  scratch.style.opacity = "0";
  document.body.append(scratch);
  scratch.select();
  const ok = document.execCommand("copy");
  scratch.remove();
  if (!ok) throw new Error("copy rejected");
}

for (const btn of document.querySelectorAll("[data-copy-target]")) {
  const target = document.getElementById(btn.dataset.copyTarget);
  if (!target) continue;
  btn.addEventListener("click", async () => {
    const original = btn.textContent;
    try {
      await copyText(target.textContent.trim());
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Copy failed";
    }
    setTimeout(() => { btn.textContent = original; }, 1600);
  });
}

// Smooth-scroll for in-page anchors (respects reduced motion).
if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (!id || id === "#") return;
      const el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      history.pushState(null, "", id);
    });
  }
}

// Highlight recommended download based on platform.
const downloadLinks = Array.from(document.querySelectorAll("[data-download]"));
const primaryDownload = document.querySelector("[data-download-primary]");
const labels = {
  mac: "Download for macOS",
  "mac-intel": "Download for macOS (Intel)",
  windows: "Download for Windows",
  linux: "Download for Linux",
};
if (downloadLinks.length && primaryDownload) {
  const platform = String(navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  let key = "mac";
  if (platform.includes("win")) key = "windows";
  else if (platform.includes("linux")) key = "linux";
  const map = new Map(downloadLinks.map((l) => [l.dataset.download, l.href]));
  if (map.has(key)) {
    primaryDownload.href = map.get(key);
    primaryDownload.textContent = labels[key] || primaryDownload.textContent;
    primaryDownload.dataset.download = key;
  }
  for (const l of downloadLinks) l.classList.toggle("is-recommended", l.dataset.download === key);
}

// Keep native playback, scrubbing and fullscreen available without JavaScript.
const tour = document.querySelector("#tour video");
if (tour) {
  const playButton = document.querySelector(".play-tour");
  const heroLink = document.querySelector("[data-watch]");
  const supported = Array.from(tour.querySelectorAll("source")).some(source => tour.canPlayType(source.type));
  if (supported) {
    tour.controls = false;
    playButton.hidden = false;
    async function playTour() {
      playButton.hidden = true;
      tour.controls = true;
      tour.focus({preventScroll:true});
      try {
        await tour.play();
      } catch {
        // A browser may require a direct click on the native controls.
        tour.controls = true;
      }
    }
    heroLink.addEventListener("click", playTour);
    playButton.addEventListener("click", playTour);
    tour.addEventListener("ended", () => {
      tour.controls = false;
      playButton.hidden = false;
      playButton.focus({preventScroll:true});
    });
  }
}
