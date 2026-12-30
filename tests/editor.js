import assert from "node:assert/strict";
import { launchExtension } from "./browser.js";

const context = await launchExtension();

const native = `<select name="programTypeId">
  <option value="">Choose a compiler</option>
  <option value="54">GNU G++17 7.3.0</option>
  <option value="89">GNU G++20 13.2</option>
  <option value="43">GNU GCC C11 5.1.0</option>
  <option value="31">Python 3.8</option>
  <option value="999">Unlisted language</option>
</select>`;

try {
  context.setDefaultTimeout(6000);
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.protocol === "chrome-extension:") return route.continue();
    if (url.origin !== "https://codeforces.com" || !route.request().isNavigationRequest()) return route.abort();
    const body = `<div id="body"><div id="sidebar">${url.pathname.endsWith("/B") ? native : ""}</div>
      <div id="pageContent"><div class="problem-statement"><div class="header"><div class="title">Editor test</div></div></div></div></div>`;
    return route.fulfill({ contentType: "text/html", body });
  });
  const page = await context.newPage();
  const root = page.locator("#cfr-workspace");
  const select = root.locator(".cfr-tools select");
  const editor = root.locator(".cm-content");
  const click = button => root.locator(".cfr-" + button).click();
  const type = async code => {
    await editor.click();
    await editor.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
  };
  const url = "https://codeforces.com/problemset/problem/4/";
  await page.goto(url + "A");
  await editor.waitFor();
  assert.equal(await select.inputValue(), "GNU C++20");
  for (const [selector, height] of [[".cfr-code .cfr-bar", 36], [".cfr-tools", 32]]) {
    const box = await root.locator(selector).boundingBox();
    assert.ok(Math.abs(box.height - height) <= 1, `${selector} height was ${box.height}px`);
  }
  await select.press("Tab");
  assert.notEqual(await root.locator(".cfr-tools button:focus-visible").evaluate(n => getComputedStyle(n).outlineStyle), "none");
  const comment = editor.getByText("// Write your solution here");
  await comment.dblclick();
  const selection = root.locator(".cm-selectionBackground");
  assert.equal(await selection.evaluate(n => getComputedStyle(n).backgroundColor), "rgb(48, 110, 184)");
  const line = await editor.locator(".cm-activeLine").evaluate(n => getComputedStyle(n).backgroundColor);
  assert.match(line, /^rgba\(.+, 0\.\d+\)$/, "The active line must let the selection show through");
  assert.equal(await comment.evaluate(n => getComputedStyle(n, "::selection").color), "rgb(255, 255, 255)");
  await type("int main() {\nreturn 7;\n}");
  await root.locator(".cm-focused .cm-cursor-primary").waitFor();
  assert.deepEqual(await editor.evaluate(n => {
    const style = getComputedStyle(n);
    return [style.fontSize, style.lineHeight, style.outlineStyle, getComputedStyle(n.closest(".cm-editor")).outlineStyle];
  }), ["13px", "18px", "none", "none"]);
  assert.match(await root.locator(".cfr-cursor").textContent(), /Ln 3, Ch 2/);
  await page.locator("#sidebar").evaluate((element, html) => element.innerHTML = html, native);
  await select.locator('option[value="89"]').waitFor({ state: "attached" });
  assert.equal(await select.inputValue(), "89");
  assert.equal(await select.locator("option").count(), 5);
  await editor.press("Alt+Shift+f");
  assert.equal(await editor.locator(".cm-line").nth(1).textContent(), "    return 7;");
  await select.selectOption("54");
  assert.match(await editor.innerText(), /return 7/);
  await select.selectOption("43");
  assert.match(await editor.innerText(), /stdio.h/);
  await type("my C draft");
  await click("template");
  await click("use-code");
  const template = root.locator(".cfr-template-dialog textarea");
  assert.equal(await template.inputValue(), "my C draft");
  await template.fill("my starter");
  await click("save-template");
  await template.waitFor({ state: "hidden" });
  assert.equal(await editor.innerText(), "my C draft");
  page.once("dialog", dialog => dialog.accept());
  await click("reset");
  assert.equal(await editor.innerText(), "my starter");
  await editor.press("ControlOrMeta+z");
  assert.equal(await editor.innerText(), "my C draft");
  const expandIcon = root.locator(".cfr-expand svg:visible");
  assert.ok(await expandIcon.evaluate(svg => svg.matches(":first-child")));
  await click("expand");
  assert.equal(await root.locator(".cfr-left").isVisible(), false);
  assert.ok(await expandIcon.evaluate(svg => svg.matches(":last-child")));
  await page.keyboard.press("Escape");
  assert.ok(await root.locator(".cfr-left").isVisible());
  assert.ok(await expandIcon.evaluate(svg => svg.matches(":first-child")));
  await page.goto(url + "B");
  await editor.waitFor();
  assert.equal(await select.inputValue(), "43");
  assert.equal(await editor.innerText(), "my starter");
  await select.selectOption("999");
  await type("other language");
  await page.reload();
  await editor.filter({ hasText: "other language" }).waitFor();
  assert.equal(await select.inputValue(), "999");
  await select.selectOption("31");
  await page.goto(url + "A");
  await editor.waitFor();
  await type("print(5)");
  await page.locator("#sidebar").evaluate(element => {
    element.innerHTML = '<select name="programTypeId"><option value="43">GNU GCC C11</option></select>';
  });
  await select.locator('option[value="43"]').waitFor({ state: "attached" });
  assert.equal(await select.inputValue(), "31");
  assert.equal(await editor.innerText(), "print(5)");
  await select.selectOption("43");
  assert.equal(await editor.innerText(), "my C draft");
  await page.goto(url + "C");
  await select.selectOption("Python");
  await type("print(7)");
  await page.locator("#sidebar").evaluate(element => {
    element.innerHTML = '<select name="programTypeId"><option value="70">PyPy 3.9</option></select>';
  });
  await select.locator('option[value="70"]').waitFor({ state: "attached" });
  assert.equal(await select.inputValue(), "Python");
  assert.equal(await editor.innerText(), "print(7)");
} finally {
  await context.close();
}
