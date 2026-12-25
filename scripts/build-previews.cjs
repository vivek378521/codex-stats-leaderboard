// Capture only the repository's fictional, offline demo. No real account data.
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

async function main() {
  const root = resolve(__dirname, "../public");
  const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({
      viewport:{width:1280, height:800}, colorScheme:"light", timezoneId:"UTC",
      reducedMotion:"reduce", locale:"en-US"
    });
    page.on("pageerror",e=>console.error(e.message));
    page.setDefaultTimeout(6000);
    await page.route(/^https?:/, route=>route.abort());
    for (const [view,selector] of Object.entries({
      comms:"#comms-demo[open]", board:".ws-board .ws-row", workspace:".ws-projects .ws-row",
      timeline:".activity-lane button", home:".ws-home"
    })) {
      if (process.argv[2] && view !== process.argv[2]) continue;
      await page.goto(pathToFileURL(resolve(root,"demo.html")).href+"?preview="+view+"#"+view);
      await page.locator(selector).first().waitFor().catch(async error=>{
        console.error(view,await page.locator("body").innerText().then(t=>t.slice(0,550)));
        throw error;
      });
      if(view==="board") {
        await page.locator(".canvas-attention").click();
        await page.getByRole("tab",{name:"Tools"}).click();
        await page.locator(".canvas-inspector").getByText("request_user_input",{exact:false}).first().waitFor();
      }
      if(view==="workspace") await page.getByText("Model costs",{exact:true}).click();
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:resolve(root,"assets", "preview-"+view+".jpg"),quality:90, animations:"disabled"});
    }
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e); process.exitCode=1});
