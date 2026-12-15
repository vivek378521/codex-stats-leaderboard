// Record fictional states of the shipped React Flow UI. No local session access.
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const root = resolve(__dirname, "../public");
const fps = 25;
const duration = 32;
async function capture(browser) {
  const page = await browser.newPage({
    viewport:{ width:1360, height:920 }, deviceScaleFactor:1.6,
    colorScheme:"dark", reducedMotion:"reduce", timezoneId:"UTC", locale:"en-US"
  });
  const scenes = {};
  await page.goto(pathToFileURL(resolve(root, "demo.html")).href + "#canvas");
  const next = page.locator(".sample-strip .next");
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
  for (const name of ["usage","projects","activity","wrapped"]) {
    const url = pathToFileURL(resolve(root, "demo.html"));
    url.searchParams.set("scene",name);
    url.hash = name;
    await page.goto(url.href);
    if (name === "wrapped") await page.waitForSelector("[data-wrapped-reveal]");
    await shot("report-"+name);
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
  const chapters=[
    [0,"Two projects are running."],
    [3,"Codex spins up two subagents."],
    [6,"One check needs your input."],
    [9,"See which tool is waiting."],
    [12.5,"Answer in Codex to resume."],
    [15,"Both checks are done."],
    [18,"Find the week’s token spike.","usage", 680,378,1.08],
    [21.5,"Compare costs by project.","projects", 680,452,1.08],
    [25,"Check your streak and forecast.","activity", 680,606,1.08],
    [28.5,"Get your Token Wrapped.","wrapped",680,460,.99],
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
    const step = chapters.findLastIndex(([time])=>time<=t);
    const [start,title,report,x,y,scale] = chapters[step];
    const u = ease((t-start)/3.5);
    const scene=report?"report-"+report:poster?"waiting":t<3?"start":t<4.45?"one":t<6?"two":t<9?"waiting":
      t<11?"usage":t<12.5?"tools":t<15?"resume":"done";
    const i=keys.findIndex(k=>k[0]>Math.min(t,17.99));
    const a=keys[i-1], b=keys[i];
    const p=ease((t-a[0])/(b[0]-a[0]));
    const [cx,targetY,z,px,py]=report?[x,y,scale+.035*u]:poster?[680,452,1.12]:a.slice(1).map((v,j)=>mix(v,b[j+1],p));
    // Crop below the interactive demo stepper throughout each camera move.
    const cy=report?targetY:Math.max(targetY,150+333/z);
    c.fillStyle=bg; c.fillRect(0,0,1440,900);
    c.fillStyle="#62e4dc";
    c.font="650 22px system-ui";
    c.fillText("codex-stats    /    "+(report?"DASHBOARD":"AGENT CANVAS"),50,55);
    c.fillStyle="#bdc7e7"; c.font="500 21px system-ui"; c.textAlign="right";
    c.fillText("Fictional sessions",1390,55); c.textAlign="left";
    c.font="bold 46px system-ui"; c.fillStyle="white";
    c.fillText(poster?"From live agents to usage stats.":title,48,119);
    if (!poster) for (let j=0;j<chapters.length;j++) {
      c.fillStyle="#485492"; c.fillRect(1056+j*34,96,28,6);
      c.fillStyle="#62e4dc"; c.fillRect(1056+j*34,96,28*clamp((t-chapters[j][0])/((chapters[j+1]?.[0]??32)-chapters[j][0])),6);
    }
    c.save();
    c.beginPath(); c.roundRect(48,164,1344,666,22);
    c.strokeStyle="#6873a8"; c.lineWidth=2; c.stroke(); c.clip();
    c.fillStyle="#0d1120"; c.fillRect(48,164,1344,666);
    // Isolate a single report panel when neighboring rows would be cut off.
    const crop = { projects:[216,489], activity:[572,267], wrapped:[48,824] }[report];
    if (crop) {
      const [top,height] = crop;
      const img = images[scene];
      const ratio = img.width / 1360;
      const width = report === "wrapped" ? 920 : 1200;
      const factor = report === "wrapped" ? .765 + .025*u : z;
      c.drawImage(img, (680-width/2)*ratio, top*ratio, width*ratio, height*ratio,
        720-width*factor/2,497-height*factor/2,width*factor,height*factor);
    } else {
      c.drawImage(images[scene],720-cx*z,497-cy*z,1360*z,920*z);
    }
    if (!poster && t>0.55 && t<16.4) pointer(720+(px-cx)*z,497+(py-cy)*z,t);
    c.restore();
    if (report) {
      c.fillStyle="#c4cef5";
      c.font="500 21px system-ui";
      c.fillText("Sample history    /    "+(report==="wrapped"?"All time":report==="activity"?"Last 365 days":"April 17 – 23, 2026"),50,873);
    }
    if (!poster && t>=18 && t-start<.23) {
      c.fillStyle="rgba(16,21,46,"+(1-ease((t-start)/.23))+")";
      c.fillRect(0,0,1440,900);
    }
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
      "-an","-c:v","libx264","-pix_fmt","yuv420p","-crf","20","-movflags","+faststart",asset("mp4")
    ],{stdio:["pipe","inherit","inherit"]});
    const result = once(encoder,"close");
    for (let i=0;i<fps*duration;i++) {
      if (!encoder.stdin.write(await frame(i/fps))) await once(encoder.stdin,"drain");
    }
    encoder.stdin.end();
    if ((await result)[0]) throw Error("MP4 encoding failed");
    execFileSync("ffmpeg",["-loglevel","error","-y","-i",asset("mp4"),
      "-c:v","libvpx-vp9","-b:v","0","-crf","28","-row-mt","1","-speed","4",asset("webm")]);
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
