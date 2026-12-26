// Run against the local preview's sample data with Playwright installed.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");

async function check() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:"reduce"});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const base = "http://127.0.0.1:" + (process.env.PORT || 4173);
    for (const width of [1360,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.goto(base+"/leaderboard/?q=hopper");
      await page.click("[data-rank='2'] button");
      const dialog = page.locator("[data-rank-card]");
      const intent = new URL(await dialog.locator("[data-open-x]").getAttribute("href"));
      assert.match(intent.searchParams.get("text"), /#2 of /);
      assert.equal(new URL(intent.searchParams.get("url")).searchParams.get("q"),"grace_hopper");
      assert.equal(await page.evaluate(() => document.body.scrollWidth),width);
      const download = page.waitForEvent("download");
      await page.click("[data-save-card]");
      assert.equal((await download).suggestedFilename(),"codex-stats-rank.png");
      await page.keyboard.press("Escape");
      await page.click("[data-reset]");
      await page.waitForSelector("[data-rank='1']");
      const codex = page.locator('[data-legend] [data-cli="codex"]');
      await codex.click();
      await page.waitForSelector('[data-legend] [aria-pressed="true"]');
      assert.equal(await page.locator("[data-agent]").inputValue(), "codex");
      await codex.click();
      await page.waitForSelector('[data-legend] [aria-pressed="true"]',{state:"detached"});
      await page.click("[data-next]");
      await page.waitForSelector("[data-rank='11']");
      assert.equal(await page.evaluate(()=>document.activeElement.id),"board-title");
      await page.click("[data-rank='11'] button");
      assert.match(await dialog.locator("canvas").getAttribute("aria-label"),/#11 of /);
      await page.keyboard.press("Escape");
      await page.click("[data-agent-view]");
      await page.waitForSelector("#endpoint");
      assert.equal(await page.locator("[name=offset]").inputValue(),"10");
      assert.equal(await page.locator("[name=limit]").inputValue(),"10");
      await page.locator("[name=agent]").selectOption("claude");
      await page.locator("[name=q]").fill("A & B");
      const endpoint = new URL(await page.locator("#endpoint").textContent());
      assert.equal(endpoint.searchParams.get("q"),"A & B");
      assert.equal(endpoint.searchParams.get("agent"),"claude");
      const prompt = await page.locator("#request-prompt").textContent();
      assert(prompt.includes(endpoint.href) && prompt.includes("clis.claude"));
      await page.locator(".request-preview summary").click();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.locator("[name=limit]").fill("101");
      assert(await page.locator('[data-copy-target="request-prompt"]').isDisabled());
      console.log("Rank cards and request builder passed at",width);
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
