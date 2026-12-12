"use strict";

// Draw from the same public snapshot as the row, even if the live rank changes.
const rankCard = (() => {
  const dialog = document.querySelector("[data-rank-card]");
  const canvas = dialog.querySelector("canvas");
  const status = dialog.querySelector("[role=status]");
  const share = dialog.querySelector("[data-open-x]");
  const copy = dialog.querySelector("[data-copy-card]");
  const save = dialog.querySelector("[data-save-card]");
  const colors = {codex:"#8794ff",claude:"#ffae75",opencode:"#54dcd2",hermes:"#da94ff",dsh:"#f08cbe"};

  function draw(entry,total) {
    const ctx = canvas.getContext("2d");
    const bg = ctx.createLinearGradient(0,630,1200,0);
    bg.addColorStop(0,"#0b1026");
    bg.addColorStop(.68,"#19224c");
    bg.addColorStop(1,"#393dad");
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,1200,630);
    function label(text,x,y,size,color="#ffffff",width=1080,weight=700) {
      ctx.fillStyle = color;
      ctx.font = `${weight} ${size}px system-ui,sans-serif`;
      ctx.fillText(text,x,y,width);
    }
    const muted = "#bbc6ef";
    ctx.save();
    ctx.transform(1,0,-.2,1,70,47);
    ["#62e4dc","#a3afff","#6574ff"].forEach((color,i) => {
      ctx.fillStyle = color;
      ctx.fillRect(i*19,26-i*13,13,18+i*13);
    });
    ctx.restore();
    label("codex-stats",133,84,36);
    ctx.textAlign = "right";
    const stamp = new Date().toLocaleDateString("en-US",{dateStyle:"medium"});
    label(stamp,1136,82,24,muted);
    ctx.textAlign = "left";
    label("GLOBAL RANK",64,172,22,muted);
    label("#"+numberFormat.format(entry.rank),52,322,166,"#62e4dc",526,800);
    label("of "+numberFormat.format(total)+" entries",66,376,32,muted,500);
    label(entry.username,610,200,51,"#ffffff",526);
    label(formatTokens(entry.totalTokens),608,304,90,"#ffffff",526,800);
    label("all-time tokens",612,360,32,muted);
    const agents = Object.entries(entry.clis || {}).filter(([,n]) => n>0).sort((a,b) => b[1]-a[1]);
    const sum = agents.reduce((s,[,n]) => s+n,0);
    let x = 64;
    for (const [key,n] of agents) {
      ctx.fillStyle = colors[key] || muted;
      const width = n/sum*1072;
      ctx.fillRect(x,425,width,15);
      x += width;
    }
    if (!sum) {
      ctx.fillStyle = "#445080";
      ctx.fillRect(64,425,1072,2);
    }
    const stats = [
      ["SESSIONS",numberFormat.format(entry.sessions)],
      ["REQUESTS",numberFormat.format(entry.requests)],
      ["TOP AGENT",CLI_LABELS[agents[0]?.[0]] || "—"]
    ];
    stats.forEach(([name,value],i) => {
      label(name,64+i*355,508,21,muted);
      label(value,64+i*355,568,44,"#fff",i===2 ? 362 : 320);
    });
  }

  function png() {
    return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable"))));
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({"image/png":png()})]);
      status.textContent = "Copied. Paste the card into your X draft.";
    } catch {
      status.textContent = "Copy unavailable. Download the PNG and attach it to your post.";
    }
  };
  return {
    get open() { return dialog.open; },
    show(entry,total) {
      draw(entry,total);
      save.href = canvas.toDataURL("image/png");
      const text = `${entry.username} ranks #${entry.rank} of ${numberFormat.format(total)} on codex-stats with ${formatTokens(entry.totalTokens)} all-time tokens. ${numberFormat.format(entry.sessions)} sessions · ${numberFormat.format(entry.requests)} requests.`;
      canvas.setAttribute("aria-label",text);
      const url = new URL(document.querySelector('link[rel="canonical"]').href);
      url.searchParams.set("q",entry.username);
      share.href = "https://twitter.com/intent/tweet?" + new URLSearchParams({text,url:url.href});
      status.textContent = "Copy or download the image first, then add it to your X draft.";
      dialog.showModal();
    }
  };
})();
