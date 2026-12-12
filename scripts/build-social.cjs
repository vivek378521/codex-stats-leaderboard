// Render the site's own typography, logo and canvas artwork at card resolution.
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

async function build() {
  const {hash, pages, sync} = await import("./social.mjs");
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:1200,height:630}});
    for (const name of Object.keys(pages)) {
      const template = pathToFileURL(resolve(__dirname,"social.html"));
      template.hash = name;
      await page.goto(template.href);
      await page.evaluate(async () => {
        document.body.className = location.hash.slice(1);
        await document.fonts.ready;
        await document.querySelector("img").decode();
      });
      const png = await page.screenshot();
      const filename = `share-${name}-${hash(png)}.png`;
      writeFileSync(resolve(__dirname,"../public/assets",filename),png);
      sync(name,filename,true);
      console.log(filename);
    }
  } finally {
    await browser.close();
  }
}
build().catch(error=>{console.error(error);process.exitCode=1;});
