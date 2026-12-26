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
    assert(Math.abs(Number(length)-32)<.1);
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
      assert.equal(await page.locator(".hero-actions a").first().getAttribute("href"), "./demo#canvas");
      await page.locator(".quick-toggle").click();
      assert(await page.locator("#quick-install").isVisible());
      assert.equal(await page.locator("#quick-command").textContent(),await page.locator("#cmd-run").textContent());
      await fits();
      await page.locator(".quick-toggle").click();
      assert.equal(await page.locator("#screen-link strong").innerText(),"Open Agent Canvas ↗");
      const link=page.locator(".canvas-try");
      assert.equal(await link.getAttribute("href"),"./demo#canvas");
      const chartData = await page.evaluate(() => series);
      await page.locator('[aria-controls="sample-usage"]').click();
      assert.equal(await page.locator(".day-detail strong").innerText(),"296,000 tokens");
      await page.locator(".day-bars button").nth(2).focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator(".day-detail small").innerText(),"1 session · 9 requests · $0.15 est.");
      await page.keyboard.press("End");
      assert.equal(await page.locator(".day-detail span").innerText(),"April 23");
      await page.locator('[aria-controls="sample-canvas"]').click();
      assert(await link.isVisible());
      await page.locator('[data-metric="sessions"]').click();
      assert.equal(await page.locator(".metric-value strong").innerText(),"18");
      assert.equal(await page.locator(".usage h3 a").getAttribute("href"),"./demo#sessions");
      await page.locator('[data-metric="cost"]').click();
      assert.equal(await page.locator(".metric-value strong").innerText(),"$3.55");
      await page.locator('[data-metric="requests"]').click();
      assert.equal(await page.locator(".metric-value strong").innerText(),"202");
      await page.locator(".points button").nth(2).focus();
      assert.equal(await page.locator(".metric-value strong").innerText(),"52");
      await page.locator("[data-film]").click();
      await page.waitForFunction(()=>document.querySelector("video").currentTime>0);
      assert.equal(Math.round(await page.locator("video").evaluate(v=>v.duration)),32);
      await page.locator('[data-seek="25"]').click();
      await page.waitForFunction(()=>document.querySelector("video").currentTime>=25);
      await page.keyboard.press("Escape");
      await page.waitForFunction(()=>document.querySelector("video").paused);
      for (const key of ["workspace","timeline","home","board","comms","canvas"]) {
        await page.locator('[data-screen="'+key+'"]').click();
        await page.locator("#screen-link img").evaluate(img=>img.decode());
        assert.equal(await page.locator("#screen-link").getAttribute("href"), "./demo#"+key);
        assert.equal(await page.locator('.view-picker [aria-pressed=true]').count(),1);
        await fits();
      }
      const samples = await page.locator("main a[href^='./demo#']").evaluateAll(links=>links.map(a=>a.hash));
      for (const hash of new Set([...samples,"#workspace","#timeline","#sessions","#usage","#requests"].filter(hash=>hash!=="#canvas"))) {
        await page.goto(url("demo.html")+"?view="+hash.slice(1)+hash);
        const selector = {
          "#comms":"#comms-demo[open]", "#board":".ws-board", "#list":".agent-rows:not(.ws-board)", "#workspace":".ws-projects",
          "#home":".ws-home", "#timeline":".ws-activity",
          "#insights":"#findings table", "#parent":".canvas-inspector", "#waiting":".canvas-inspector", "#offline":".canvas-inspector",
          "#requests":".window.is-active .trend", "#sessions":".window.is-active .trend",
          "#cost":".window.is-active .trend", "#usage":".window.is-active .trend",
          "#projects":".window.is-active .compare", "#activity":".personal:not([hidden]) .calendar",
          "#wrapped":"[data-wrapped-reveal]", "#graphs":'body[data-view="visual"]', "#stats":'body[data-view="stats"]'
        }[hash];
        await page.locator(selector).first().waitFor();
        if(hash === "#comms") {
          const dialog = page.locator("#comms-demo");
          await dialog.getByText("Pause sharing").click();
          assert(await dialog.locator(".send").isDisabled());
          await dialog.getByText("Resume sharing").click();
          await dialog.locator(".send").click();
          await dialog.locator(".reply").waitFor();
          await dialog.getByText("Reset example").click();
          assert(await dialog.locator(".reply").isHidden());
          assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
          await dialog.getByLabel("Close Comms").click();
        }
        if(["#sessions","#requests"].includes(hash)) assert.equal(await page.locator(".window.is-active .trend select").inputValue(),hash.slice(1));
        if(hash === "#cost") assert.equal(await page.locator(".window.is-active .trend select").inputValue(),"estimated_cost_usd");
        if(hash === "#offline") assert.match(await page.locator(".inspector-head").innerText(), /Test offline sync/);
        if(hash === "#waiting") assert.match(await page.locator(".inspector-head").innerText(), /Check duplicate bookmarks/);
      }
      await page.goto(url("demo.html")+"#canvas");
      assert.equal(await page.locator(".agent-dock").count(),0);
      await page.locator(".canvas-attention").waitFor();
      await fits();
      assert.equal(await page.locator(".canvas-session-list option").count(),5);
      // Focus the waiting card before checking it on small viewports.
      await page.locator(".canvas-attention").click();
      await page.locator(".session-card.status-waiting").waitFor();
      await page.getByRole("tab",{name:"Tools"}).click();
      await page.getByText("request_user_input",{exact:false}).first().waitFor();
      await page.keyboard.press("Escape");
      const next=page.locator(".sample-strip .next");
      await next.click();
      await page.locator(".canvas-attention").waitFor({state:"detached"});
      await next.click();
      await page.getByText("Restart demo",{exact:false}).waitFor();
      if(width===1360) {
        const folded = page.getByText("2 subagents · ended",{exact:false});
        await folded.waitFor();
        assert.equal(await page.locator(".session-card.status-done").count(),2);
        await folded.click();
        await page.locator(".session-card.status-done").nth(3).waitFor();
        await page.locator(".react-flow__edge-path").nth(1).waitFor();
        assert.equal(await page.locator(".session-card.status-done").count(),4);
        assert.equal(await page.locator(".react-flow__edge-path").count(),2);
      }
      await next.click();
      assert.equal(await page.locator(".canvas-session-list option").count(),3);
      await page.locator(".sample-strip .play").click();
      await page.waitForFunction(()=>document.querySelector(".sample-strip .position").textContent==="2 / 6");
      await page.locator(".sample-strip .play").click();
      await page.locator(".sample-strip .back").click();
      assert.equal(await page.locator(".sample-strip .position").innerText(),"1 / 6");
      await page.goto(url("demo.html")+"?overview");
      assert.equal(await page.locator("body").getAttribute("data-view"),"summary");
      const week = await page.locator('.window[data-scope="overview"][data-window="week"] .trend[data-series]')
        .evaluate(el=>JSON.parse(el.dataset.series));
      for (const [metric,values] of Object.entries(chartData)) {
        const field = {cost:"estimated_cost_usd",tokens:"total_tokens"}[metric] || metric;
        assert.deepEqual(values, week.map(day=>day[field]), "Homepage sample drifted from demo: "+metric);
      }
      await page.locator('[data-view-button="canvas"]').click();
      await page.locator(".canvas-attention").waitFor();
      await page.goto(url("demo.html")+"?launch=1#canvas");
      await page.locator("#launcher select[name=harness]").selectOption("Claude Code");
      await page.locator("#launcher select[name=model]").selectOption({index:1});
      await page.getByRole("button",{name:"Launch agent"}).click();
      await page.getByRole("button",{name:"Send sample instruction"}).click();
      await page.getByText("12 tests passed",{exact:false}).first().waitFor();
      await page.getByRole("button",{name:"Inspect session"}).click();
      await page.locator(".inspector-head").filter({hasText:"Run the test suite"}).waitFor();
      await fits();
      await page.keyboard.press("Escape");
      await page.locator(".canvas-inspector").waitFor({state:"hidden"});
      for (const [suffix, selector] of [
        ["#canvas", ".mast .demo-home"],
        ["?overview", ".mast .demo-home"],
        ["?launch=1#canvas", "#launcher .demo-home"]
      ]) {
        await page.goto(url("demo.html")+suffix);
        await fits();
        await page.locator(selector).click();
        await page.locator("#hero-title").waitFor();
      }
      await page.goto(url("tour.html")+"?chapter=cost");
      await page.locator('[data-chapter="cost"]').click();
      await page.waitForFunction(()=>document.querySelector("video").currentTime>8);
      assert.deepEqual(errors,[]);
      console.log("Passed homepage, video, simulated sessions and tour at",width);
      await page.close();
    }
    for (const [platform, ua, expected] of [
      ["Linux armv8l", "Android Mobile", null], ["MacIntel", "iPad", null],
      ["Win32", "Windows NT 10.0; Win64; x64", "windows"], ["Linux x86_64", "Linux x86_64", "linux"]
    ]) {
      const device = await browser.newPage({userAgent:ua});
      await device.addInitScript(platform => {
        Object.defineProperty(navigator,"platform",{value:platform});
        Object.defineProperty(navigator,"userAgentData",{value:undefined});
      },platform);
      await device.goto(url("index.html"));
      assert.equal(await device.locator("[data-download-primary]").getAttribute("data-download"),expected);
      await device.close();
    }
    const probe = await browser.newPage();
    for(const width of [320,560,768,900,1060,1440]) {
      await probe.setViewportSize({width,height:900});
      await probe.goto(url("index.html"));
      assert(await probe.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), "Overflow at "+width);
      const bounds = await probe.locator(".run").evaluateAll(cards=>cards.map(c=>c.getBoundingClientRect().toJSON()));
      assert(bounds[1].bottom < bounds[2].top && bounds[0].right < bounds[1].left, "Overlapping nodes at "+width);
    }
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
