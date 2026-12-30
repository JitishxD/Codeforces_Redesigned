import assert from "node:assert/strict";
import { compilerLanguage, matchCompiler } from "../src/editor/compilers.js";
import { launchExtension } from "./browser.js";

for (const [label, language] of [
  ["GNU G++20 13.2", "C++"], ["Clang++20", "C++"], ["GNU GCC C11", "C"],
  ["PyPy 3-64", "Python"], ["Node.js 15", "JavaScript"], ["Java 21", "Java"],
  ["Rust 2021", "Rust"], ["C# 10", "C#"], ["Unknown compiler", "Unknown compiler"],
]) assert.equal(compilerLanguage(label), language);

function pick(value, ...labels) {
  const options = labels.map((text, i) => ({ text, value: String(i), matches: () => false }));
  return matchCompiler({ options }, { programTypeId: value, language: compilerLanguage(value) })?.text;
}
assert.equal(pick("GNU C++20", "Clang++20", "GNU G++20 13.2"), "GNU G++20 13.2");
assert.equal(pick("GNU C++14", "GNU G++14 6.4.0", "GNU G++20 13.2"), "GNU G++14 6.4.0");
assert.equal(pick("C++", "GNU G++17", "GNU G++20"), undefined);
assert.equal(pick("PyPy", "Python 3.12", "PyPy 3-64"), "PyPy 3-64");
assert.equal(pick("Python", "Python 2.7", "Python 3.13"), "Python 3.13");
assert.equal(pick("Node.js", "JavaScript V8", "Node.js 15"), "Node.js 15");
assert.equal(pick("C", "GNU G++17", "GNU GCC C11"), "GNU GCC C11");
assert.equal(pick("Java", "NodeJS", "JavaScript", "Java 21"), "Java 21");
assert.equal(pick("Java 8", "Java 21", "Java 1.8.0_241"), "Java 1.8.0_241");
assert.equal(pick("Java 21", "Java 1.8", "Java 21 64bit"), "Java 21 64bit");

const context = await launchExtension();
const site = "https://codeforces.com";
const contest = "/group/TeamA/contest/2305";
const options = '<option value="54">GNU G++17 7.3.0</option><option value="89">GNU G++20 13.2</option>';
let extra = "";
let custom;
let redirect = false;
let compilers = options;
const solution = "int main() { return 0; }";
const sent = [];
function problem(base) {
  return `<div id="pageContent">
    <div class="second-level-menu"><a href="${base}/submit">Submit</a><a href="${base}/customtest">Custom test</a></div>
    <div class="problem-statement"><div class="header"><div class="title">G2. Test</div></div>
      <div class="sample-test"><div class="input"><pre>4</pre></div><div class="output"><pre>8</pre></div></div>
    </div></div>`;
}
function form(run, archive) {
  const problem = archive ? '<input name="submittedProblemCode">' :
    '<select name="submittedProblemIndex"><option>A</option><option>G2</option></select>';
  return `<form method="post" class="submit-form">
    <select name="programTypeId"></select>
    ${run ? '<textarea name="input"></textarea>' : problem}
    <textarea name="source" hidden></textarea><div id="editor" class="ace_editor"></div>
    ${extra}<input type="submit" value="${run ? "Run" : "Submit"}">
    </form><script>
      const f = document.querySelector("form");
      f.onsubmit = e => { e.preventDefault(); f.dataset.sent = Number(f.dataset.sent || 0) + 1 };
      const ace = document.querySelector("#editor");
      ace.env = { editor: { getValue: () => ace.textContent, setValue: value => ace.textContent = value } };
      setTimeout(() => { f.programTypeId.innerHTML = '${compilers}'; }, 100);
    </script>`;
}
try {
  context.setDefaultTimeout(8000);
  await context.route("**/*", route => {
    const req = route.request(), url = new URL(req.url());
    if (url.protocol === "chrome-extension:") return route.continue();
    if (req.method() !== "GET") sent.push(req.url());
    if (url.origin !== site || req.method() !== "GET") return route.abort();
    if (redirect && url.pathname === "/problemset/submit") {
      return route.fulfill({ contentType: "text/html",
        body: '<script>location.replace("/contest/2305/submit" + location.hash)</script>' });
    }
    const archive = url.pathname.startsWith("/problemset/");
    const run = url.pathname.endsWith("/customtest");
    const body = url.pathname.includes("/problem/")
      ? problem(archive ? "/problemset" : contest) : run && custom ? custom : form(run, archive);
    return route.fulfill({ contentType: "text/html", body });
  });
  const page = await context.newPage();
  const select = page.locator(".cfr-tools select");
  const editor = page.locator(".cm-content");
  async function launch(action) {
    const opened = context.waitForEvent("page");
    if (action === "shortcut") await editor.press("ControlOrMeta+Enter");
    else await page.locator(".cfr-" + action).click();
    const target = await opened;
    await target.getByRole("status").waitFor();
    return target;
  }
  await page.goto(site + contest + "/problem/G2");
  await select.selectOption("GNU C++20");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText(solution);
  const submit = await launch("shortcut");
  assert.equal(new URL(submit.url()).pathname, contest + "/submit");
  assert.equal(await submit.locator('[name="submittedProblemIndex"]').inputValue(), "G2");
  assert.equal(await submit.locator('[name="programTypeId"]').inputValue(), "89");
  assert.equal(await submit.locator('[name="source"]').inputValue(), solution);
  assert.equal(await submit.locator("#editor").textContent(), solution);
  assert.equal(await submit.locator("form").getAttribute("data-sent"), "1");
  await submit.reload();
  await submit.locator("option[value='89']").waitFor({ state: "attached" });
  assert.equal(await submit.locator("form").getAttribute("data-sent"), null);
  assert.equal(await submit.locator('[name="source"]').inputValue(), "");
  await submit.close();

  const run = await launch("test");
  assert.equal(await run.locator('[name="input"]').inputValue(), "4");
  assert.equal(await run.locator("form").getAttribute("data-sent"), "1");
  await run.close();
  await page.goto(site + "/problemset/problem/2305/G2");
  await select.selectOption("GNU C++20");
  custom = `<div id="pageContent">
    <select name="programTypeId">${options}</select><textarea id="sourceCodeTextarea"></textarea>
    <textarea id="input"></textarea><input type="button" id="run-button" value="Run">
    <script>document.querySelector("#run-button").onclick = () => document.body.dataset.ran = "yes";</script>
  </div>`;
  const customRun = await launch("test");
  assert.equal(await customRun.locator("#sourceCodeTextarea").inputValue(), solution);
  assert.equal(await customRun.locator("#input").inputValue(), "4");
  assert.equal(await customRun.locator("body").getAttribute("data-ran"), "yes");
  await customRun.goto(site + "/problemset/submit#cfr-wrong-tab");
  await customRun.locator("option[value='89']").waitFor({ state: "attached" });
  assert.equal(await customRun.locator("form").getAttribute("data-sent"), null);
  assert.equal(await customRun.locator("textarea").inputValue(), "");
  await customRun.close();
  custom = custom.replace('id="input"', 'placeholder="Custom Input"');
  const alternate = await launch("test");
  assert.equal(await alternate.getByPlaceholder("Custom Input").inputValue(), "4");
  assert.equal(await alternate.locator("body").getAttribute("data-ran"), "yes");
  await alternate.close();
  custom = `<div id="pageContent">
    <select id="customTestLanguage"><option value="70" selected>PyPy 3.10</option>${options}</select>
    <textarea id="customTestSource"></textarea><textarea id="customTestInput"></textarea>
    <button type="button">Run</button>
    <script>
      window.runs = [];
      document.querySelector("button").onclick = () => runs.push([
        document.querySelector("#customTestLanguage").value,
        document.querySelector("#customTestSource").value,
        document.querySelector("#customTestInput").value
      ]);
    </script>
  </div>`;
  const nativeRun = await launch("test");
  assert.deepEqual(await nativeRun.evaluate(() => window.runs), [["89", solution, "4"]]);
  await nativeRun.close();

  custom = form(true, true) + `<script>
    ace.textContent = "unsaved code in Ace";
    f.input.value = "4";
  </script>`;
  const cancelled = await launch("test");
  assert.equal(await cancelled.locator("#editor").textContent(), "unsaved code in Ace");
  assert.equal(await cancelled.locator("form").getAttribute("data-sent"), null);
  await page.locator(".cfr-result:not(.cfr-error)", { hasText: "Run cancelled" }).waitFor();
  await cancelled.close();

  custom = form(true, true) + '<script>f.input.value = "manual input"</script>';
  const manual = await launch("test");
  assert.match(await manual.getByRole("status").textContent(), /Run cancelled/);
  assert.equal(await manual.locator('[name="programTypeId"]').inputValue(), "54");
  assert.equal(await manual.locator('[name="source"]').inputValue(), "");
  assert.equal(await manual.locator('[name="input"]').inputValue(), "manual input");
  await manual.close();

  compilers = '<option value="70" selected>PyPy 3.10</option>' + options;
  custom = form(true, true) + `<script>
    ace.textContent = f.source.value = "print(input())";
    f.input.value = "previous input";
    f.programTypeId.onchange = () => { ace.textContent = f.source.value = "print(input())"; };
  </script>`;
  compilers = options;
  context.once("dialog", dialog => dialog.accept());
  const conflict = await launch("test");
  const testValues = () => conflict.locator("form").evaluate(f => [
    f.programTypeId.value, f.source.value, f.querySelector("#editor").textContent, f.input.value, f.dataset.sent
  ]);
  assert.deepEqual(await testValues(), ["89", solution, solution, "4", "1"]);
  conflict.once("dialog", dialog => dialog.accept());
  await conflict.getByRole("button", { name: "Restore previous test" }).click();
  assert.deepEqual(await testValues(), ["70", "print(input())", "print(input())", "previous input", "1"]);
  await conflict.close();

  redirect = true;
  const opened = context.waitForEvent("page");
  await page.locator(".cfr-submit").click();
  const moved = await opened;
  await moved.waitForURL(url => url.pathname === "/contest/2305/submit");
  await moved.locator("option[value='89']").waitFor({ state: "attached" });
  assert.equal(await moved.locator("form").getAttribute("data-sent"), null);
  assert.equal(await moved.locator("textarea").inputValue(), "");
  redirect = false;
  const hash = new URL(moved.url()).hash;
  assert.match(hash, /^#cfr-/);
  await moved.goto(site + "/problemset/submit?submittedProblemCode=2305G2" + hash);
  await moved.locator("option[value='89']").waitFor({ state: "attached" });
  assert.equal(await moved.locator("form").getAttribute("data-sent"), null);
  assert.equal(await moved.locator("textarea").inputValue(), "");
  await moved.close();
  extra = '<div class="cf-turnstile"></div>';
  const protectedPage = await launch("submit");
  assert.equal(await protectedPage.locator('[name="submittedProblemCode"]').inputValue(), "2305G2");
  assert.equal(await protectedPage.locator("form").getAttribute("data-sent"), null);
  await protectedPage.close();
  extra = `<script>
    document.querySelector("textarea").onchange = () => {
      document.querySelector("#editor").textContent = "old draft";
    };
  </script>`;
  const changed = await launch("submit");
  assert.equal(await changed.locator("#editor").textContent(), "old draft");
  assert.equal(await changed.locator("form").getAttribute("data-sent"), null);
  await changed.close();
  extra = `<script>
    const restored = document.querySelector("#editor");
    restored.textContent = "restored draft";
    document.querySelector("select").onchange = () => restored.textContent = "";
  </script>`;
  const restored = await launch("submit");
  assert.equal(await restored.locator("#editor").textContent(), "restored draft");
  assert.equal(await restored.locator("form").getAttribute("data-sent"), null);
  await restored.close();
  extra = "";
  compilers = '<option value="54">GNU G++17</option>';
  const wrong = await launch("submit");
  assert.match(await wrong.getByRole("status").textContent(), /compiler/);
  assert.equal(await wrong.locator("form").getAttribute("data-sent"), null);
  assert.deepEqual(sent, []);
} finally {
  await context.close();
}
