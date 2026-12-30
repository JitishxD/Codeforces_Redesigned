import assert from "node:assert/strict";
import { launchExtension } from "./browser.js";

const context = await launchExtension();

const submissions = `<div class="roundbox sidebox borderTopRound">
  <div class="caption titled">→ Last submissions<div class="top-links"></div></div>
  <table class="rtable smaller">
    <tr><th style="width:2.5em">Submission</th><th style="width:7em">Time</th><th>Verdict</th></tr>
    <tr><td><a href="/contest/4/submission/404094913">404094913</a></td>
      <td>Dec/30/2026 07:23</td><td><span class="verdict-accepted">Happy New Year!</span></td></tr>
    <tr><td><a href="/contest/4/submission/404094912">404094912</a></td>
      <td>Dec/30/2026 07:20</td><td><span class="verdict-rejected">Wrong answer on test 2</span></td></tr>
  </table>
</div>`;

const mashup = `<div class="roundbox sidebox">
  <div class="caption titled">→ Clone Contest to Mashup</div>
  <div data-page-url="/data/sidebarFrames" style="display:none">
    <div>You can clone this contest to a mashup.</div>
    <div><form method="post" action="/mashup" onsubmit="this.dataset.submitted = 'yes'; return false">
      <input type="submit" value="Clone Contest">
    </form></div>
  </div>
</div>`;

const timeWarning = "We upgraded the judging servers. To adjust the time limit constraint, a solution execution time will be multiplied by 3.";
const problem = `<!doctype html>
  <style>a:link{color:blue!important}.ttypography .MathJax{color:black!important;filter:invert(1)!important}</style>
  <div id="body">
  <div id="header"><a href="/profile/solver">solver</a></div>
  <div id="sidebar">
    <div class="roundbox highlight-blue sidebox">
      <div class="caption titled">→ Attention<div class="top-links"></div></div>
      <div>${timeWarning}</div>
    </div>
    ${submissions}
    <div class="sidebar-menu"><a href="/blog/entry/123">Tutorial</a></div>
    <div class="sidebox ContestVirtualFrame">
      <div class="caption titled">→ Virtual participation</div>
      <div data-page-url="/data/sidebarFrames">
        <div>Only ICPC mode is supported for virtual contests.</div>
        <div><form action="/contest/2305/virtual" method="get"><input type="submit" value="Start virtual contest"></form></div>
      </div>
    </div>
    ${mashup}
  </div>
  <div id="pageContent">
  <div class="second-level-menu">
    <a href="/problemset/submit">Submit</a><a href="/problemset/customtest">Run</a>
  </div>
  <style>
    .problemindexholder { position: relative; }
    .testCaseMarker { position: absolute; }
    .problemindexholder:not(:has(.test-example-line:hover)) .testCaseMarker { display: none !important; }
  </style>
  <div class="problemindexholder" problemindex="G2"><div class="ttypography">
    <div class="problem-statement">
      <div class="header"><div class="title">G2. Double it</div>
        <div class="time-limit"><div class="property-title">time limit per test</div>1 second</div>
      </div>
      <p>Compute <span class="tex-span">2<i>x</i></span> <span class="MathJax">x</span>.</p>
      <div class="sample-tests"><div class="sample-test">
        <div class="input"><pre data-content="123"><div class="test-example-line">123</div></pre></div>
        <div class="output"><pre>246</pre></div>
      </div></div>
    </div>
  </div>
    <div class="testCaseMarker" style="top:100px;left:-8px;display:block">1</div>
    <div class="testCaseMarker" style="top:1e+20px;left:1e+20px;display:block">1</div>
  </div>
</div></div>`;

const compiler = `<select name="programTypeId"><option>GNU C++20</option><option>Python 3</option></select>`;
const pages = {
  "/problemset/problem/2305/G2": problem,
  "/problemset/problem/2305/B": problem.replace('/profile/solver', '/enter').replace(submissions, "").replace(mashup, "")
    .replace(timeWarning, "The contest has finished."),
  "/problemset": '<div id="body"><div class="roundbox"><table class="datatable"><tr class="accepted-problem"><td>OK</td></tr></table></div></div>',
  "/problemset/customtest": compiler + `<textarea name="source"></textarea>
    <script>setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<textarea name="input"></textarea>'), 150)</script>`,
  "/problemset/submit": compiler + `<input name="submittedProblemCode"><div class="ace_editor"></div>
    <script>
      const ace = document.querySelector(".ace_editor");
      ace.env = { editor: { getValue: () => ace.textContent, setValue: code => ace.textContent = code } };
    </script>`,
};

try {
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  let metadataRequests = 0;
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.protocol === "chrome-extension:") return route.continue();
    if (url.origin !== "https://codeforces.com") return route.abort();
    if (url.pathname === "/api/problemset.problems") {
      metadataRequests++;
      return route.fulfill({ json: { result: { problems: [
        { contestId: 42, index: "G2", rating: 800, tags: ["greedy"] },
        { contestId: 2305, index: "G2", rating: 2000, tags: ["trees"] },
      ] } } });
    }
    const body = pages[url.pathname] ?? "<p>Unavailable</p>";
    return route.fulfill({ contentType: "text/html", body });
  });
  await page.goto("https://codeforces.com/problemset/problem/2305/G2");
  const workspace = page.locator("#cfr-workspace");
  await workspace.waitFor();
  const icon = workspace.locator(".cfr-logo img");
  assert.equal(await icon.evaluate(async img => { await img.decode(); return img.naturalWidth; }), 48);
  const runIcon = workspace.locator(".cfr-test svg");
  assert.deepEqual(await runIcon.evaluate(svg => [svg.ariaHidden, svg.clientWidth, svg.clientHeight, svg.getBBox().width > 0]),
    ["true", 16, 16, true]);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(face => face.status === "loaded").map(face => face.family);
  });
  for (const family of ["KaTeX_Typewriter", "KaTeX_Main", "KaTeX_Math"]) {
    assert.ok(fonts.includes(family), `Missing font ${family}`);
  }
  assert.equal(await page.evaluate(async () => {
    const faces = [...document.fonts].filter(face => face.family.startsWith("KaTeX_"));
    await Promise.all(faces.map(face => face.load()));
    return faces.length;
  }), 20);
  assert.equal(await workspace.locator(".problem-statement .title").textContent(), "G2. Double it");
  const timeHelp = workspace.locator(".time-limit").getByRole("button", { name: "Judging time adjustment" });
  const tip = workspace.getByRole("tooltip");
  await timeHelp.hover();
  assert.equal(await tip.innerText(), timeWarning);
  await workspace.locator(".problem-statement .title").hover();
  assert.equal(await tip.count(), 0);
  await timeHelp.focus();
  assert.equal(await tip.innerText(), timeWarning);
  await timeHelp.blur();
  assert.equal(await tip.count(), 0);
  assert.match(await workspace.locator(".cfr-cases").textContent(), /123.*246/s);
  const scrollSize = () => workspace.locator(".cfr-description").evaluate(el => [el.scrollHeight, el.scrollWidth]);
  const beforeHover = await scrollSize();
  await workspace.locator(".test-example-line").hover();
  assert.equal(await workspace.locator(".testCaseMarker").first().isVisible(), true);
  assert.deepEqual(await scrollSize(), beforeHover, "Hovering a sample expanded the problem statement");
  const colors = locator => locator.evaluate(n => [getComputedStyle(n).color, getComputedStyle(n).backgroundColor]);
  assert.deepEqual(await colors(workspace.locator(".cfr-submit")), ["rgb(83, 214, 149)", "rgb(41, 44, 50)"]);
  assert.equal((await colors(workspace.locator(".MathJax")))[0], "rgb(241, 244, 255)");
  assert.equal(await workspace.locator(".MathJax").evaluate(n => getComputedStyle(n).filter), "none");
  assert.equal(await workspace.locator(".cfr-profile").textContent(), "solver");
  assert.equal(await workspace.locator(".cfr-status").getAttribute("href"), "/problemset/status/2305/problem/G2?my=on");
  const lastSubmissions = workspace.locator(".cfr-left .cfr-bar").getByRole("button", { name: "Last submissions" });
  const history = workspace.getByRole("table", { name: "Last submissions" });
  assert.equal(await history.isVisible(), false);
  await lastSubmissions.click();
  assert.equal(await lastSubmissions.getAttribute("aria-pressed"), "true");
  assert.equal(await workspace.locator(".cfr-description").isVisible(), false);
  assert.deepEqual(await history.locator("th, td").allTextContents(), [
    "Submission", "Time", "Verdict", "404094913", "Dec/30/2026 07:23", "Happy New Year!",
    "404094912", "Dec/30/2026 07:20", "Wrong answer on test 2",
  ]);
  const submission = history.getByRole("link", { name: "404094913" });
  assert.equal(await submission.getAttribute("href"), "/contest/4/submission/404094913");
  assert.equal(await submission.getAttribute("target"), "_blank");
  await workspace.locator(".cfr-show-description").click();
  assert.equal(await lastSubmissions.getAttribute("aria-pressed"), "false");
  assert.equal(await history.isVisible(), false);
  assert.equal(await workspace.locator(".cfr-editorial").getAttribute("href"), "https://codeforces.com/blog/entry/123");
  await workspace.locator(".cfr-materials").click();
  assert.equal(await workspace.getByText("All submissions").getAttribute("href"), "/problemset/status");
  assert.equal(await workspace.getByRole("link", { name: "Virtual participation" }).getAttribute("href"), "/contest/2305/virtual");
  await workspace.getByRole("button", { name: "About Virtual participation" }).hover();
  assert.equal(await tip.innerText(), "Only ICPC mode is supported for virtual contests.");
  await workspace.getByText("Contest home").hover();
  assert.equal(await tip.count(), 0);
  await workspace.getByRole("button", { name: "About Clone Contest to Mashup" }).focus();
  assert.equal(await tip.innerText(), "You can clone this contest to a mashup.");
  const clone = workspace.getByRole("button", { name: "Clone Contest to Mashup", exact: true });
  const nativeClone = page.locator('#sidebar form[action="/mashup"]');
  await clone.evaluate(button => button.click());
  assert.equal(await nativeClone.getAttribute("data-submitted"), null);
  await clone.click();
  assert.equal(await nativeClone.getAttribute("data-submitted"), "yes");
  assert.equal(await workspace.locator("#cfr-links").isVisible(), false);
  const topics = workspace.locator(".cfr-meta summary");
  await topics.click();
  assert.equal(metadataRequests, 0);
  await workspace.locator(".cfr-meta button").click();
  const rating = await workspace.getByText("Rating 2000").boundingBox();
  const summary = await topics.boundingBox();
  assert.equal(rating.height, summary.height, "Expanded topics stretched the rating badge");
  assert.ok(summary.y >= rating.y + rating.height, "Topics should start below the rating");
  assert.equal(metadataRequests, 1);
  const tag = workspace.locator(".cfr-meta details span");
  assert.equal(await tag.textContent(), "trees");
  assert.equal((await tag.boundingBox()).y, summary.y);
  await workspace.locator(".cfr-notes").click();
  await workspace.locator(".cfr-current-note textarea").fill("Look at leaves");
  await workspace.locator(".cfr-browse").click();
  await workspace.locator(".cfr-notebook article small", { hasText: "2000 · trees" }).waitFor();
  await lastSubmissions.click();
  assert.equal(await workspace.locator(".cfr-notepad").isVisible(), false);
  assert.ok(await history.isVisible());
  const divider = workspace.getByRole("separator", { name: "Problem width" });
  const initial = await divider.boundingBox();
  await divider.press("ArrowRight");
  assert.ok((await divider.boundingBox()).x > initial.x);
  await workspace.locator(".cfr-tools select").selectOption("Python");
  const editor = workspace.locator(".cm-content");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("my_draft");
  await page.locator("#cfr-original").click();
  await page.locator("#pageContent .problem-statement").waitFor();
  assert.equal(await page.locator("#pageContent .time-limit button").count(), 0);
  assert.ok(await page.locator("#sidebar .verdict-accepted").isVisible());
  assert.equal(await page.locator("#pageContent .cfr-meta").count(), 0);
  assert.notEqual((await colors(page.locator("body")))[1], "rgb(16, 17, 20)");
  await page.getByRole("button", { name: "Switch To New UI", exact: true }).click();
  assert.ok(await history.isVisible());
  const draft = editor.filter({ hasText: "my_draft" });
  await draft.waitFor();
  await page.reload();
  await draft.waitFor();
  const custom = workspace.locator(".cfr-custom");
  const input = workspace.locator(".cfr-cases textarea");
  await custom.click();
  await input.fill("45\n67");
  await workspace.locator(".cfr-add").click();
  await input.fill("second");
  await page.reload();
  await custom.nth(1).click();
  assert.equal(await input.inputValue(), "second");
  page.once("dialog", dialog => dialog.accept());
  await workspace.locator(".cfr-delete-case").click();
  assert.equal(await custom.count(), 1);
  assert.equal(await input.inputValue(), "45\n67");
  await workspace.locator(".cfr-collapse").click();
  assert.equal(await input.isVisible(), false);
  await workspace.locator(".cfr-testcases").click();
  await input.waitFor();
  for (const action of ["test", "submit"]) {
    const opened = context.waitForEvent("page");
    await workspace.locator(`.cfr-${action}`).click();
    const form = await opened;
    await form.getByRole("status").waitFor();
    await workspace.locator(".cfr-result").waitFor();
    assert.equal(await form.locator("select").inputValue(), "Python 3");
    if (action === "test") {
      assert.equal(await form.locator('[name="source"]').inputValue(), "my_draft");
      assert.equal(await form.locator('[name="input"]').inputValue(), "45\n67");
    } else {
      assert.equal(await form.locator(".ace_editor").textContent(), "my_draft");
      assert.equal(await form.locator('[name="submittedProblemCode"]').inputValue(), "2305G2");
    }
    await form.close();
  }
  pages["/problemset/customtest"] = compiler + '<textarea name="source">keep this</textarea><textarea name="input"></textarea>';
  await workspace.locator(".cfr-testcases").click();
  await workspace.getByRole("button", { name: "Case 1", exact: true }).click();
  const opened = context.waitForEvent("page");
  await workspace.locator(".cfr-test").click();
  const form = await opened;
  await form.getByRole("status").waitFor();
  assert.equal(await form.locator('[name="source"]').inputValue(), "keep this");
  assert.equal(await form.locator('[name="input"]').inputValue(), "");
  await form.close();
  await workspace.locator(".cfr-testcases").click();
  await lastSubmissions.click();
  for (const width of [768, 940, 1024, 1160, 320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const panelOverflow = await history.evaluate(({ parentElement: panel }) => panel.scrollWidth - panel.clientWidth);
    assert.equal(panelOverflow, 0, `Submissions overflowed at ${width}px`);
    for (const selector of [".cfr-layout", ".cfr-left .cfr-bar", ".cfr-cases .cfr-bar", ".cfr-nav"]) {
      const overflow = await workspace.locator(selector).evaluate(n => n.scrollWidth - n.clientWidth);
      assert.equal(overflow, 0, `${selector} overflowed by ${overflow}px at ${width}px`);
    }
  }
  await workspace.locator(".cfr-notes").click();
  await workspace.locator(".cfr-notepad").waitFor();
  assert.equal(await history.isVisible(), false);
  await workspace.locator(".cfr-show-description").click();
  await workspace.locator(".cfr-description").waitFor();
  await page.goto("https://codeforces.com/problemset/problem/2305/B");
  await workspace.locator(".cfr-signin").waitFor();
  assert.equal(await timeHelp.count(), 0);
  await workspace.locator(".cfr-materials").click();
  assert.equal(await clone.count(), 0);
  await page.keyboard.press("Escape");
  assert.equal(await lastSubmissions.count(), 0);
  assert.equal(await history.count(), 0);
  assert.equal(await workspace.locator(".cfr-signin").getAttribute("href"), "https://codeforces.com/enter");
  assert.equal(await workspace.locator(".cfr-submit").count(), 0);
  await page.goto("https://codeforces.com/problemset");
  assert.equal((await colors(page.locator("body")))[1], "rgb(16, 17, 20)");
  assert.equal((await colors(page.locator("td")))[1], "rgb(24, 58, 48)");
  await page.setViewportSize({ width: 1100, height: 844 });
  await page.goto("https://codeforces.com/problemset/problem/2305/G2");
  await workspace.locator(".cfr-back").click();
  await page.waitForURL("https://codeforces.com/problemset");
  await page.goto("https://codeforces.com/problemset/problem/2305/A");
  assert.equal(await workspace.count(), 0);
  assert.equal(await page.locator("body").innerText(), "Unavailable");
  assert.notEqual((await colors(page.locator("body")))[1], "rgb(16, 17, 20)");
  console.log("Workspace, navigation, metadata, cases, draft recovery and handoffs passed.");
} finally {
  await context.close();
}
