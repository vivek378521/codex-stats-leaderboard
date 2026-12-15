// Check the static site and both videos without network access or a database.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFileSync } = require("node:child_process");

const root = resolve(__dirname, "../public");
const url = name => pathToFileURL(resolve(root,name)).href;
async function main() {
  for (const type of ["mp4","webm"]) {
    const length = execFileSync("ffprobe",["-v","error","-show_entries","format=duration",
      "-of","csv=p=0",resolve(root,"assets/agent-canvas."+type)]);
    assert(Math.abs(Number(length)-18)<.1);
  }
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const width of [1360,390]) {
      const page = await browser.newPage({
        viewport:{width,height:width===390?844:920}, reducedMotion:"reduce",
        timezoneId:width===390?"Pacific/Auckland":"America/Los_Angeles"
      });
      page.setDefaultTimeout(6500);
      const errors=[];
      page.on("pageerror", error=>errors.push(error.message));
      page.on("request",req=>{if (/^https?:/.test(req.url())) errors.push(req.url())});
      const fits = async () => assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.goto(url("index.html"));
      await fits();
      const link=page.locator(".canvas-try");
      assert.equal(await link.getAttribute("href"),"./demo#canvas");
      await page.locator(width===390?".play-tour":"[data-watch]").click();
      await page.waitForFunction(()=>document.querySelector("video").currentTime>0);
      assert.equal(Math.round(await page.locator("video").evaluate(v=>v.duration)),18);
      await page.goto(url("demo.html")+"#canvas");
      await page.locator(".canvas-attention").waitFor();
      await fits();
      assert.equal(await page.locator(".canvas-session-list option").count(),5);
      await page.locator(".session-card.status-waiting").waitFor();
      await page.locator(".canvas-attention").click();
      await page.getByRole("tab",{name:"Tools"}).click();
      await page.getByText("request_user_input",{exact:false}).first().waitFor();
      await page.keyboard.press("Escape");
      const next=page.locator(".sample-strip button");
      await next.click();
      await page.locator(".canvas-attention").waitFor({state:"detached"});
      await next.click();
      await page.getByText("Restart demo",{exact:false}).waitFor();
      if(width===1360) {
        assert.equal(await page.locator(".session-card.status-done").count(),4);
        assert.equal(await page.locator(".react-flow__edge-path").count(),2);
      }
      await next.click();
      assert.equal(await page.locator(".canvas-session-list option").count(),3);
      await page.goto(url("demo.html")+"?overview");
      assert.equal(await page.locator("body").getAttribute("data-view"),"summary");
      await page.locator('[data-view-button="canvas"]').click();
      await page.locator(".canvas-attention").waitFor();
      await page.goto(url("tour.html")+"?chapter=cost");
      await page.locator('[data-chapter="cost"]').click();
      await page.waitForFunction(()=>document.querySelector("video").currentTime>8);
      assert.deepEqual(errors,[]);
      console.log("Passed homepage, video, simulated sessions and tour at",width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
