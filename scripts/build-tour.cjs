// Offline production tool. Run with Playwright, Chromium and ffmpeg installed.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const root = resolve(__dirname, "../public");
const fps = 25;
const seconds = 24;

async function capture(browser) {
  const page = await browser.newPage({
    viewport: {width:1360, height:900}, deviceScaleFactor:1.5, reducedMotion:"reduce"
  });
  await page.goto(pathToFileURL(resolve(root, "demo.html")).href);
  await page.waitForSelector(".window.is-active .plot text");
  const panel = page.locator(".window.is-active");
  const frames = {};
  async function shot(name) {
    await page.waitForTimeout(100);
    frames[name] = (await page.screenshot()).toString("base64");
  }
  await shot("start");
  const plot = await panel.locator(".plot").boundingBox();
  for (let i=0;i<3;i++) {
    await page.mouse.move(plot.x+51+i*(plot.width-74)/6,plot.y+115);
    await shot("day"+i);
  }
  await page.mouse.click(10,190);
  await panel.locator(".trend select").selectOption("estimated_cost_usd");
  await shot("cost");
  await panel.locator('button[aria-label="Bar chart"]').click();
  await shot("bars");
  await panel.locator(".cost-change summary").click();
  await panel.locator(".cost-change").evaluate(el => scrollBy(0,el.getBoundingClientRect().bottom-816));
  await page.mouse.move(0,0);
  await shot("project");
  await page.locator("[data-theme-switch]").click();
  await page.locator(".personal:visible input").fill("10");
  await page.locator(".personal:visible input").blur();
  await page.mouse.move(0,0);
  await page.evaluate(() => scrollTo(0,document.body.scrollHeight));
  await shot("graphs");
  await page.locator('[data-action="open-wrapped"]').click();
  await page.locator("[data-wrapped-go]").click();
  await page.mouse.move(0,0);
  await page.waitForSelector("[data-wrapped-reveal]");
  await shot("wrapped");
  await page.close();
  return frames;
}

// Composite the actual demo views. Camera targets use the dashboard's CSS pixels.
async function setup(frames) {
  const images = {};
  for (const [name, src] of Object.entries(frames)) {
    const img = new Image();
    img.src = "data:image/png;base64," + src;
    await img.decode();
    images[name] = img;
  }
  const canvas = document.createElement("canvas");
  canvas.width=1440;
  canvas.height=900;
  const ctx = canvas.getContext("2d", {alpha:false});
  ctx.imageSmoothingQuality = "high";
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => clamp(n)**2*(3-2*clamp(n));
  const mix = (a,b,p) => a+(b-a)*p;
  const titles = [
    "See a week of usage across agents.",
    "Find the day your tokens peaked.",
    "Switch to cost and compare days.",
    "See which project drove the increase.",
    "Check your streak and monthly forecast.",
    "Discover your coding style in Wrapped."
  ];
  const backdrop = ctx.createLinearGradient(0,0,1440,900);
  backdrop.addColorStop(0,"#10152e");
  backdrop.addColorStop(.55,"#192350");
  backdrop.addColorStop(1,"#303477");
  window.frameAt = t => {
    const step = Math.floor(t/4);
    const u = t%4;
    ctx.fillStyle=backdrop;
    ctx.fillRect(0,0,1440,900);
    ctx.font="600 22px system-ui";
    ctx.fillStyle="#9fafff";
    ctx.fillText("codex-stats   /   DEMO",56,54);
    ctx.font="bold 42px system-ui";
    ctx.fillStyle="white";
    ctx.fillText(titles[step],54,113);
    for (let i=0;i<6;i++) {
      const x=1050+i*57;
      ctx.fillStyle="#424e81";
      ctx.fillRect(x,78,49,6);
      ctx.fillStyle="#62e4dc";
      ctx.fillRect(x,78,49*clamp(t/4-i),6);
    }
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(54,154,1332,702,22);
    ctx.clip();
    ctx.fillStyle=step===5 ? "#10152e" : "#f5f7fc";
    ctx.fillRect(54,154,1332,702);
    let name="start", cx=680, cy=493, zoom=1;
    let cursor;
    if (step===0) {
      const move=ease((u-.55)/2.6);
      cy=mix(450,447,move);
      zoom=mix(.98,1.01,move);
    } else if (step===1 || step===2) {
      const move=ease((t-4)/.95);
      cx=mix(680,470,move);
      cy=mix(447,583,move);
      zoom=mix(1.01,1.64,move);
      if (step===1) {
        const i=2*ease((u-1)/1.65);
        if (u>.95) name="day"+Math.round(i);
        cursor=[153+i*110.5, 576, 0];
      } else {
        const first=ease(u/.8);
        const second=ease((u-1.6)/.6);
        name=u<.8 ? "day2" : u<2.2 ? "cost" : "bars";
        cursor=[mix(374,732,first)+second*89, mix(576,423,first), u<1.6 ? u-.8 : u-2.2];
      }
    } else if (step===3) {
      name="project";
      cx=680;
      cy=mix(485,499,ease(u/2));
      zoom=1.07;
    } else if (step===4) {
      name="graphs";
      cy=mix(521,564,ease(u/3));
      zoom=1.07;
    } else {
      name="wrapped";
      cy=450;
      zoom=mix(.96,.90,ease(u/3));
    }
    ctx.translate(720,505);
    ctx.scale(zoom,zoom);
    ctx.translate(-cx,-cy);
    ctx.drawImage(images[name],0,0,1360,900);
    if (cursor && t>4.94 && t<11.5) {
      const [x,y,age]=cursor;
      ctx.translate(x,y);
      if (age>0 && age<.5) {
        ctx.beginPath();
        ctx.arc(0,0,6+age*48,0,Math.PI*2);
        ctx.strokeStyle="rgba(79,91,246,"+(1-age*2)+")";
        ctx.lineWidth=3;
        ctx.stroke();
      }
      const arrow=new Path2D("M0 0L4 24L10 18L15 27L20 24L15 15L24 14Z");
      ctx.fillStyle="#121832";
      ctx.strokeStyle="white";
      ctx.lineWidth=2;
      ctx.fill(arrow);
      ctx.stroke(arrow);
    }
    ctx.restore();
    if (step>0 && step!==2 && u<.28) {
      ctx.fillStyle="rgba(16,21,46,"+(1-ease(u/.28))+")";
      ctx.fillRect(0,0,1440,900);
    }
    return canvas.toDataURL("image/jpeg",.95).split(",")[1];
  };
}

async function build() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const frames = await capture(browser);
    const studio = await browser.newPage();
    await studio.evaluate(setup,frames);
    const ffmpeg = spawn("ffmpeg",[
      "-loglevel","error","-y","-f","image2pipe","-framerate",String(fps),"-i","-",
      "-an","-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p",
      "-movflags","+faststart",resolve(root,"assets/tour.mp4")
    ],{stdio:["pipe","inherit","inherit"]});
    const finished = once(ffmpeg,"close");
    try {
      for (let i=0;i<seconds*fps;i++) {
        const frame = await studio.evaluate(t=>window.frameAt(t),i/fps);
        if (!ffmpeg.stdin.write(Buffer.from(frame,"base64"))) await once(ffmpeg.stdin,"drain");
      }
    } finally {
      ffmpeg.stdin.end();
    }
    const [code] = await finished;
    if (code) throw new Error("ffmpeg failed with code "+code);
    const webm = spawn("ffmpeg", [
      "-loglevel","error","-y","-i",resolve(root,"assets/tour.mp4"),
      "-c:v","libvpx-vp9","-crf","26","-b:v","0","-row-mt","1","-speed","4",
      resolve(root,"assets/tour.webm")
    ],{stdio:"inherit"});
    if ((await once(webm,"close"))[0]) throw new Error("WebM encoding failed");
  } finally {
    await browser.close();
  }
}
build().catch(error => {console.error(error); process.exitCode=1;});
