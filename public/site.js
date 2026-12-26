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
  windows: "Download for Windows",
  linux: "Download for Linux",
};
if (downloadLinks.length && primaryDownload) {
  const platform = String(navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  // Keep the release chooser on phones, tablets and ambiguous CPU types.
  const mobile = navigator.userAgentData?.mobile || /android|iphone|ipad|mobile/i.test(navigator.userAgent);
  let key;
  if (!mobile && !/arm|aarch/i.test(navigator.userAgent + platform)) {
    if (platform.startsWith("win")) key = "windows";
    else if (platform.includes("linux") && /x86_64|amd64/i.test(navigator.userAgent + platform)) key = "linux";
  }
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
    const list = document.querySelector(".chapters");
    const chapters = Array.from(document.querySelectorAll("[data-chapter]"));
    const id = new URLSearchParams(location.search).get("chapter");
    const start = chapters.find(button => button.dataset.chapter === id) || chapters[0];
    let current = start;

    function highlight(active) {
      current = active;
      for (const button of chapters) {
        if (button === active) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      }
    }

    async function playTour(chapter) {
      const moveFocus = !chapter || document.activeElement === playButton;
      playButton.hidden = true;
      tour.controls = true;
      if (chapter) {
        highlight(chapter);
        tour.currentTime = Number(chapter.dataset.time);
      }
      if (moveFocus) {
        tour.focus({preventScroll:true});
      }
      try {
        await tour.play();
      } catch {
        // Native controls remain available if the browser blocks playback.
        tour.controls = true;
      }
    }
    if (list) {
      list.hidden = false;
      highlight(start);
      if (start !== chapters[0]) {
        playButton.querySelector("span").textContent = "from " + start.querySelector("time").textContent;
      }
      for (const chapter of chapters) {
        chapter.addEventListener("click", () => playTour(chapter));
      }
      tour.addEventListener("timeupdate", () => {
        const active = chapters.findLast(button => Number(button.dataset.time) <= tour.currentTime);
        if (active && current !== active) highlight(active);
      });
      const feedback = list.querySelector(".share-result");
      const copy = list.querySelector("[data-copy-chapter]");
      let timeout;
      copy.addEventListener("click", async () => {
        const url = new URL(document.querySelector('link[rel="canonical"]').href);
        const chapter = current;
        url.searchParams.set("chapter", chapter.dataset.chapter);
        clearTimeout(timeout);
        try {
          await copyText(url.href);
          feedback.textContent = "Link copied for " + chapter.querySelector("time").textContent;
          timeout = setTimeout(() => { feedback.textContent = ""; }, 2800);
        } catch {
          feedback.textContent = url.href;
        }
      });
    }
    heroLink?.addEventListener("click", () => playTour());
    playButton.addEventListener("click", () => playTour(start));
    tour.addEventListener("ended", () => {
      tour.controls = false;
      playButton.hidden = false;
      playButton.focus({preventScroll:true});
    });
  }
}
