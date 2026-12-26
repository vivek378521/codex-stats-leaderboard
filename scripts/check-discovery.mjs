import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = file => readFileSync(new URL("../public/" + file, import.meta.url), "utf8");
const base = "https://codex-stats-leaderboard.vercel.app";
for (const [file, path] of [["index.html","/"],["leaderboard/index.html","/leaderboard/"],["agents.html","/agents"]]) {
  const html = read(file);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema.url, base+path);
  assert.ok(html.includes('rel="canonical" href="'+schema.url+'"'));
  assert.ok(read("sitemap.xml").includes("<loc>"+schema.url+"</loc>"));
  for (const link of ["/agents","/llms.txt","/openapi.json"]) {
    assert.ok(html.includes('href="'+link+'"'),file+" missing "+link);
  }
}
const spec = JSON.parse(read("openapi.json"));
assert.equal(spec.servers[0].url,base);
assert.deepEqual(Object.keys(spec.paths),["/api/leaderboard"]);
const route = spec.paths["/api/leaderboard"];
assert.deepEqual(Object.keys(route),["get"]);
const params = Object.fromEntries(route.get.parameters.map(p=>[p.name,p.schema]));
assert.equal(params.limit.maximum,100);
assert.equal(params.limit.default,50);
assert.equal(params.offset.default,0);
for (const key of params.agent.enum) {
  assert.ok(read("agents.html").includes('value="'+key+'"'));
  assert.ok(read("llms-full.txt").includes(key));
}
for (const file of ["llms.txt","agents.txt","llms-full.txt"]) {
  assert.ok(read(file).includes(base+"/openapi.json"));
  assert.ok(read(file).includes(base+"/api/leaderboard"));
}
console.log("Agent discovery checks passed");
