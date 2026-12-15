// Record fictional states of the shipped React Flow UI. No local session access.
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const root = resolve(__dirname, "../public");
const fps = 25;
const duration = 18;
async function capture(browser) {
  const page = await browser.newPage({
    viewport:{ width:1360, height:920 }, deviceScaleFactor:1.6,
    colorScheme:"dark", reducedMotion:"reduce", timezoneId:"UTC", locale:"en-US"
  });
  const scenes = {};
  await page.goto(pathToFileURL(resolve(root, "demo.html")).href + "#canvas");
  const next = page.locator(".sample-strip button");
  const shot = async name => {
    await page.mouse.move(0,0);
    await page.waitForTimeout(200);
    scenes[name] = (await page.screenshot()).toString("base64");
  };
  await page.waitForSelector(".canvas-attention");
  await shot("waiting");
  await page.locator(".canvas-attention").click();
  await shot("usage");
  await page.getByRole("tab",{name:"Tools"}).click();
  await shot("tools");
  await page.keyboard.press("Escape");
  for (const name of ["resume","done","start","one","two"]) {
    await next.click();
    await shot(name);
  }
  await page.close();
  return scenes;
}

async function setup(scenes) {
  const images = {};
  for (const [key,value] of Object.entries(scenes)) {
    const img = new Image();
    img.src = "data:image/png;base64,"+value;
    await img.decode();
    images[key] = img;
  }
  const canvas = document.createElement("canvas");
  canvas.width=1440;
  canvas.height=900;
  const c=canvas.getContext("2d",{alpha:false});
  c.imageSmoothingQuality="high";
  const bg=c.createLinearGradient(0,0,1440,900);
  bg.addColorStop(0,"#10152e");
  bg.addColorStop(.52,"#1f2655");
  bg.addColorStop(1,"#333583");
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,p)=>a+(b-a)*p;
  const captions=[
    "Follow two projects at once.",
    "Watch Codex delegate two checks.",
    "See which agent needs an answer.",
    "Inspect usage and recent tools.",
    "Reply in Codex and watch work resume.",
    "See when each check finishes."
  ];
  // Camera in dashboard CSS pixels. The last two arguments are pointer coordinates.
  const keys = [
    [0,490,401,1.38,282,367], [2.3,496,397,1.52,667,388],
    [3.1,678,421,1.12,397,407], [4.1,678,421,1.12,639,394],
    [5.65,680,452,1.12,659,602], [6.3,680,452,1.12,652,389],
    [7.5,803,402,1.36,706,373], [8.8,803,402,1.36,1225,189],
    [9.1,803,402,1.36,1225,189], [10.2,992,374,1.45,1082,376],
    [10.95,992,374,1.45,1006,233], [11.65,992,374,1.45,1081,401],
    [12.5,992,374,1.45,1237,191], [13.45,455,499,1.29,701,375],
    [14.6,455,499,1.29,674,549], [15.4,455,499,1.29,672,549],
    [16.8,680,452,1.12,387,500], [18,680,452,1.12,387,500]
  ];
  function pointer(x,y,t) {
    c.save();
    c.translate(x,y);
    for (const click of [9,11,12.5]) {
      const u=(t-click)/.45;
      if (u<0 || u>1) continue;
      c.strokeStyle="rgba(101,245,222,"+(1-u)+")";
      c.lineWidth=4;
      c.beginPath(); c.arc(0,0,10+32*u,0,Math.PI*2); c.stroke();
    }
    c.fillStyle="white";
    c.strokeStyle="#10152e";
    c.lineWidth=2;
    c.lineJoin="round";
    const cursor=new Path2D("M0 0L3 29L10 22L17 34L23 30L16 19L27 18Z");
    c.fill(cursor); c.stroke(cursor);
    c.restore();
  }
  window.frameAt = (t,poster=false) => {
    const step=Math.floor(t/3);
    const scene=poster?"waiting":t<3?"start":t<4.45?"one":t<6?"two":t<9?"waiting":
      t<11?"usage":t<12.5?"tools":t<15?"resume":"done";
    const i=keys.findIndex(k=>k[0]>t);
    const a=keys[i-1], b=keys[i];
    const p=ease((t-a[0])/(b[0]-a[0]));
    const [cx,targetY,z,px,py]=poster?[680,452,1.12]:a.slice(1).map((v,j)=>mix(v,b[j+1],p));
    // Crop below the interactive demo stepper throughout each camera move.
    const cy=Math.max(targetY,150+333/z);
    c.fillStyle=bg; c.fillRect(0,0,1440,900);
    c.fillStyle="#62e4dc";
    c.font="650 22px system-ui";
    c.fillText("codex-stats    /    AGENT CANVAS",50,55);
    c.fillStyle="#bdc7e7"; c.font="500 21px system-ui"; c.textAlign="right";
    c.fillText("Fictional sessions",1390,55); c.textAlign="left";
    c.font="bold 46px system-ui"; c.fillStyle="white";
    c.fillText(poster?"See your agents work together.":captions[step],48,119);
    if (!poster) for (let j=0;j<6;j++) {
      c.fillStyle="#485492"; c.fillRect(1056+j*57,96,48,6);
      c.fillStyle="#62e4dc"; c.fillRect(1056+j*57,96,48*clamp(t/3-j),6);
    }
    c.save();
    c.beginPath(); c.roundRect(48,164,1344,666,22);
    c.strokeStyle="#6873a8"; c.lineWidth=2; c.stroke(); c.clip();
    c.fillStyle="#0d1120"; c.fillRect(48,164,1344,666);
    c.drawImage(images[scene],720-cx*z,497-cy*z,1360*z,920*z);
    if (!poster && t>0.55 && t<16.4) pointer(720+(px-cx)*z,497+(py-cy)*z,t);
    c.restore();
    return canvas.toDataURL("image/jpeg",.96).split(",")[1];
  };
}

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const scenes = await capture(browser);
    const page = await browser.newPage();
    await page.evaluate(setup, scenes);
    const frame = async (time, poster=false) => Buffer.from(await page.evaluate(
      ([t,still])=>window.frameAt(t,still),[time,poster]),"base64");
    const asset = suffix => resolve(root,"assets/agent-canvas."+suffix);
    writeFileSync(asset("jpg"),await frame(6,true));
    const encoder = spawn("ffmpeg",[
      "-loglevel","error","-y","-f","image2pipe","-framerate",String(fps),"-vcodec","mjpeg","-i","-",
      "-an","-c:v","libx264","-pix_fmt","yuv420p","-crf","17","-movflags","+faststart",asset("mp4")
    ],{stdio:["pipe","inherit","inherit"]});
    const result = once(encoder,"close");
    for (let i=0;i<fps*duration;i++) {
      if (!encoder.stdin.write(await frame(i/fps))) await once(encoder.stdin,"drain");
    }
    encoder.stdin.end();
    if ((await result)[0]) throw Error("MP4 encoding failed");
    execFileSync("ffmpeg",["-loglevel","error","-y","-i",asset("mp4"),
      "-c:v","libvpx-vp9","-b:v","0","-crf","23","-row-mt","1","-speed","4",asset("webm")]);
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
