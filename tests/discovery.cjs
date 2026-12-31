// Exercise the generated pages without network access or live counter writes.
const {chromium} = require("playwright-core");
const {existsSync} = require("node:fs");
const {resolve} = require("node:path");
const assert = require("node:assert/strict");
const root = resolve(process.argv[2] || "public");
const origin = "https://dhilipsiva.dev";
const events = [], failures = [], outside = [];

async function preview(browser, javaScriptEnabled = true) {
  const page = await browser.newPage({javaScriptEnabled, viewport:{width:1366,height:940}});
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => failures.push(error.message));
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) { outside.push(request.url()); return route.abort(); }
    if (url.pathname === "/_counts") {
      events.push({payload:request.postDataJSON(), referrer:request.headers().referer});
      return route.fulfill({status:204});
    }
    const path = resolve(root, "." + url.pathname, url.pathname.endsWith("/") ? "index.html" : "");
    if (!path.startsWith(root + "/") || !existsSync(path)) {
      failures.push("Missing " + url.pathname);
      return route.fulfill({status:404});
    }
    return route.fulfill({path});
  });
  return page;
}
async function run(browser) {
  const page = await preview(browser);
  const goto = path => page.goto(origin + path);
  const shot = name => process.env.SCREEN_DIR && page.screenshot({path:process.env.SCREEN_DIR + "/" + name + ".png"});
  await goto("/");
  await page.evaluate(() => document.fonts.ready);
  await shot("home");
  assert.equal(await page.locator(".path").count(), 3);
  await page.click(".theme-toggle");
  await page.setViewportSize({width:375, height:860});
  await shot("mobile");
  await page.locator("#nav-switch").focus();
  await page.keyboard.press("Space");
  await page.click(".nav a[href='/music/']");
  await page.waitForURL(origin + "/music/");
  await page.waitForSelector("html[data-theme=light]");
  await page.click(".theme-toggle");
  const routes = ["/", "/start/", "/music/", "/music/i-will-stay-standing/", "/lucy/",
    "/musings/", "/musings/page/2/", "/neuro-symbolic/", "/neuro-symbolic/lesson-1/", "/rights-videos/",
    "/books/", "/books/ultimate-neuro-symbolic-reasoning/", "/things-i-built/",
    "/things-i-built/casnu/", "/all/", "/updates/", "/subscribe/", "/search/", "/contact/", "/talks/", "/uses/"];
  for (const path of routes) {
    await goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320,375]) {
      await page.setViewportSize({width, height:860});
      const actual = await page.evaluate(() => document.documentElement.scrollWidth);
      if (actual > width) failures.push(path + " overflows " + width + " to " + actual);
    }
    if (path === "/neuro-symbolic/lesson-1/") await shot("lesson");
  }
  // A page with videos tells YouTube nothing until somebody presses play.
  const videos = {
    "/neuro-symbolic/": [["jP4fAU8VgXY","PLAQKTXMK9CyY"]],
    "/neuro-symbolic/lesson-1/": [["jP4fAU8VgXY","PLAQKTXMK9CyY"],["fu2aYMcMxVA","PLbrBLGqmFZvg"]],
    "/rights-videos/": [["7JhmzopERYE","PLC39zhxOUor0"],["h2c7wTZof5g","PLb-PTXbpaTdI"]]
  };
  for (const [path, expected] of Object.entries(videos)) {
    await goto(path);
    assert.deepEqual(outside, [], path);
    assert.deepEqual(await page.locator("a[data-watch]").evaluateAll(all => all.map(a => a.href)),
      expected.map(([id, list]) => "https://www.youtube.com/watch?v=" + id + "&list=" + list));
    for (const [i, [id, list]] of expected.entries()) {
      await page.locator("a[data-watch]").first().click();
      const src = "https://www.youtube-nocookie.com/embed/" + id + "?list=" + list + "&autoplay=1";
      assert.equal(await page.locator("iframe.watch__screen").nth(i).getAttribute("src"), src);
      assert.ok(outside.splice(0).every(url => url === src));
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, path);
  }
  // Ask the Nibli demo everything it offers. The real engine answers, and every proof step has words.
  page.setDefaultTimeout(30000);
  await goto("/nibli/");
  let asked = 0;
  for (const name of ["syllogism", "gdpr", "drug-interactions"]) {
    await page.click(".nibli-tab[data-kb=" + name + "]");
    await page.waitForSelector(".nibli-tab[data-kb=" + name + "]:enabled");
    for (const button of await page.locator(".nibli-qbtn").all()) {
      const query = (await button.textContent()).split(" · ")[0];
      await button.click();
      await page.waitForFunction(q => document.querySelector("#result-query").textContent === "? " + q, query);
      assert.match(await page.textContent("#result-badge"), /^(TRUE|FALSE)$/, query);
      assert.doesNotMatch(await page.textContent("#nibli-result"), /undefined|\[object/, query);
      asked++;
    }
  }
  assert.equal(asked, 11);
  page.setDefaultTimeout(5000);
  await goto("/musings/");
  await page.getByRole("navigation",{name:"Pagination"}).getByText("2",{exact:true}).click();
  await page.waitForURL(origin + "/musings/page/2/");
  await page.getByRole("navigation",{name:"Pagination"}).getByText("1",{exact:true}).click();
  await page.waitForURL(origin + "/musings/");
  await goto("/musings/the-twin-in-your-tab/");
  await page.click("[data-save]");
  await page.evaluate(() => window.scrollTo(0, 1350));
  await page.waitForFunction(() => document.querySelector("progress").value > 0);
  await goto("/search/");
  await page.fill("#query","casnu");
  await page.waitForSelector("#matches a[href='/things-i-built/casnu/']");
  await page.locator("[data-shelf] a").click();
  await page.waitForFunction(() => location.hash === "#resume" && scrollY > 0);
  await page.click("[data-save]");
  await goto("/search/");
  assert.equal(await page.locator("[data-shelf]").isVisible(),false);
  assert.deepEqual(events, []);
  await page.clock.install({time:new Date("2026-12-17T09:00:00Z")});
  await goto("/subscribe/");
  assert.equal(await page.isChecked("#allow-counts"), false);
  await page.clock.runFor(61000);
  assert.deepEqual(events, []);
  await page.check("#allow-counts");
  await goto("/neuro-symbolic/lesson-1/");
  await page.clock.runFor(61000);
  await page.waitForTimeout(150);
  assert.deepEqual(events.map(e=>e.payload.event).sort(), ["active","engaged","first"]);
  await page.clock.fastForward(86400000);
  await goto("/books/godel-escher-bach/");
  await page.clock.runFor(11000);
  await goto("/things-i-built/nibli/");
  await page.clock.runFor(11000);
  await page.waitForTimeout(150);
  assert.deepEqual(events.map(e=>e.payload.event).sort(), ["active","active","engaged","engaged","first","return"]);
  assert.equal(events.find(e=>e.payload.event==="return").payload.age, 1);
  for (const {payload, referrer} of events) {
    assert.deepEqual(Object.keys(payload).sort(), ["age","event"]);
    assert.equal(referrer, origin + "/");
  }
  await goto("/subscribe/");
  await page.uncheck("#allow-counts");
  assert.equal(await page.evaluate(() => localStorage.getItem("dsiva-counts-v1")), null);
  await goto("/musings/outlive-their-meaning/");
  await page.clock.runFor(61000);
  assert.equal(events.length, 6);
  const plain = await preview(browser, false);
  await plain.setViewportSize({width:375,height:800});
  await plain.goto(origin + "/neuro-symbolic/lesson-1/");
  assert.equal(await plain.locator(".further a").first().isVisible(),true);
  assert.equal(await plain.locator("[data-reader]").isVisible(),false);
  assert.equal(await plain.locator("a[data-watch] img").first().isVisible(),true);
  await plain.click(".nav-toggle");
  await plain.click(".nav a[href='/start/']");
  await plain.waitForURL(origin + "/start/");
  assert.deepEqual(failures, []);
  console.log("Passed navigation, mobile, themes, save/resume, search, videos, Nibli demo, consent, cohort and no-script checks.");
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || "/usr/bin/google-chrome"});
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(error => { console.error(error, failures); process.exitCode = 1; });
