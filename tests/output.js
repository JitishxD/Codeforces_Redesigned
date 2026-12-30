import assert from "node:assert/strict";
import { launchExtension } from "./browser.js";

const context = await launchExtension();

const problem = `<div id="pageContent"><div class="problem-statement">
  <div class="header"><div class="title">A. Echo</div></div>
  <div class="sample-test"><div class="input"><pre>sample</pre></div><div class="output"><pre>sample</pre></div></div>
</div></div>`;
const custom = `<div id="pageContent">
  <select id="customTestLanguage"><option value="89">GNU G++20 13.2</option></select>
  <textarea id="customTestSource"></textarea><textarea id="customTestInput"></textarea>
  <textarea id="customTestOutput" readonly>stale output</textarea><button type="button">Run</button>
  <script>
    const run = document.querySelector("button");
    customTestSource.value = localStorage.source ?? "";
    customTestInput.value = localStorage.input ?? "";
    run.onclick = () => {
      const input = customTestInput.value;
      localStorage.source = customTestSource.value;
      localStorage.input = input;
      run.disabled = true;
      customTestOutput.value = "Running...";
      window.finish = () => {
        customTestOutput.value = "Echo: " + input + "\\n=====\\nUsed: 31 ms, 0 KB";
        run.disabled = false;
      };
    };
  </script>
</div>`;

try {
  context.setDefaultTimeout(8000);
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.protocol === "chrome-extension:") return route.continue();
    if (url.origin !== "https://codeforces.com" || route.request().method() !== "GET") return route.abort();
    return route.fulfill({ contentType: "text/html", body: url.pathname.endsWith("/customtest") ? custom : problem });
  });
  const page = await context.newPage();
  await page.goto("https://codeforces.com/problemset/problem/4/A");
  const result = page.locator(".cfr-result");
  const dialogs = [];
  context.on("dialog", dialog => {
    dialogs.push(dialog.message());
    return dialog.dismiss();
  });
  async function run(input, add = false) {
    await page.locator(".cfr-testcases").click();
    await page.locator(add ? ".cfr-add" : ".cfr-custom").first().click();
    await page.locator("#cfr-values textarea").fill(input);
    const opened = context.waitForEvent("page");
    await page.locator(".cfr-test").click();
    const target = await opened;
    await target.getByRole("status").waitFor();
    assert.deepEqual(dialogs, []);
    await target.locator("#pageContent button:disabled").waitFor();
    assert.equal(await target.locator("#customTestInput").inputValue(), input);
    assert.doesNotMatch(await result.textContent(), /stale output/);
    return target;
  }

  const first = await run("one\n<b>literal</b>");
  await first.evaluate(() => window.finish());
  await result.filter({ hasText: "31 ms" }).waitFor();
  assert.match(await result.textContent(), /Echo: one\n<b>literal<\/b>/);
  assert.equal(await result.locator("b").count(), 0);
  assert.equal(await result.locator("details, summary").count(), 0);
  assert.deepEqual(await result.locator("strong, pre").allInnerTexts(), [
    "Custom 1 · Input", "one\n<b>literal</b>", "Output", "Echo: one\n<b>literal</b>",
  ]);
  assert.equal(await result.locator("pre:visible").count(), 2);
  await first.getByRole("link", { name: "Back to 4A" }).click();
  await page.waitForFunction(() => !document.hidden);
  assert.ok(first.url().endsWith("/customtest"));
  await first.close();

  await page.goto("https://codeforces.com/problemset/problem/1896/A");
  const editor = page.locator(".cm-content");
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("int main() { return 0; }");
  const slow = await run("slow");
  assert.equal(await slow.locator("#customTestSource").inputValue(), "int main() { return 0; }");
  const latest = await run("latest", true);
  await latest.evaluate(() => window.finish());
  await result.filter({ hasText: "Echo: latest" }).waitFor();
  await slow.evaluate(() => window.finish());
  await slow.getByRole("status").filter({ hasText: "Test finished" }).waitFor();
  assert.match(await result.textContent(), /Echo: latest/);
  assert.doesNotMatch(await result.textContent(), /slow|stale output|Running\.\.\./);
  assert.equal(await result.locator("strong").first().textContent(), "Custom 2 · Input");
  const empty = await run("empty", true);
  await empty.evaluate(() => {
    customTestOutput.value = "\n=====\nUsed: 15 ms, 0 KB";
    document.querySelector("#pageContent button").disabled = false;
  });
  await result.getByText("(No output)").waitFor();
  const failed = await run("error", true);
  await failed.evaluate(() => {
    customTestOutput.value = "Compilation error\nmissing declaration";
    document.querySelector("#pageContent button").disabled = false;
  });
  await result.filter({ hasText: "missing declaration" }).waitFor();
  const worker = context.serviceWorkers()[0];
  const activeTab = () => worker.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id);
  await page.bringToFront();
  const original = await activeTab();
  await worker.evaluate(() => chrome.storage.local.set({ runInBackground: true }));
  const background = await run("background");
  assert.equal(await activeTab(), original);
  await background.evaluate(() => window.finish());
  await result.filter({ hasText: "Echo: background" }).waitFor();
  assert.ok(!background.isClosed());
  for (const inBackground of [true, false]) {
    await worker.evaluate(value => chrome.storage.local.set({ runInBackground: value, closeRunTab: true }), inBackground);
    const target = await run("automatic " + inBackground);
    assert.equal(await activeTab() === original, inBackground);
    const closed = target.waitForEvent("close");
    await target.evaluate(() => window.finish());
    await closed;
    assert.match(await result.textContent(), /Echo: automatic/);
  }
  console.log("Custom output, case labels, return link, concurrent runs, empty output and diagnostics passed.");
} finally {
  await context.close();
}
