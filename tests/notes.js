import assert from "node:assert/strict";
import { launchExtension } from "./browser.js";

const context = await launchExtension();

try {
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.protocol === "chrome-extension:") return route.continue();
    if (url.origin !== "https://codeforces.com") return route.abort();
    const a = url.pathname.endsWith("/A");
    const body = `<!doctype html><div id="body">
      <div id="sidebar"><span class="tag-box">${a ? "dp" : "trees"}</span></div>
      <div id="pageContent"><div class="problem-statement">
        <div class="header"><div class="title">${a ? "A. Count" : "B. Depth"}</div></div>
      </div></div></div>`;
    return route.fulfill({ contentType: "text/html", body });
  });
  const problem = "https://codeforces.com/problemset/problem/40/";
  const text = page.getByRole("textbox", { name: "Problem note", exact: true });
  const saved = page.locator(".cfr-current-note [role=status]", { hasText: "Saved locally" });
  const note = "Keep <script> as plain text";
  await page.goto(problem + "A");
  const editor = page.locator(".cm-content");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("snapshot_code");
  await page.locator(".cfr-notes").click();
  await text.fill(note);
  await page.reload();
  await page.locator(".cfr-notes").click();
  await saved.waitFor();
  assert.equal(await text.inputValue(), note);
  await page.locator(".cm-content").filter({ hasText: "snapshot_code" }).waitFor();
  await page.getByText("Save code snapshot").click();
  await page.getByText("Replace snapshot").waitFor();
  await page.getByLabel("Star note", { exact: true }).click();
  await page.getByLabel("Unstar note").waitFor();
  await page.reload();
  await page.locator(".cfr-notes").click();
  await saved.waitFor();
  assert.equal(await text.inputValue(), note);
  assert.equal(await page.locator(".cfr-current-note pre").textContent(), "");
  await page.locator(".cfr-current-note summary").click();
  await page.locator(".cfr-current-note pre", { hasText: "snapshot_code" }).waitFor();
  assert.equal(await page.locator(".cfr-current-note pre").innerText(), "snapshot_code");
  const popupUrl = new URL("/popup.html", await page.locator(".cfr-logo img").getAttribute("src"));
  await page.goto(problem + "B");
  await page.locator(".cfr-notes").click();
  await page.getByText("Mistake", { exact: true }).click();
  await saved.waitFor();
  await page.getByText("All notes", { exact: true }).click();
  await page.locator(".cfr-notebook article").nth(1).waitFor();
  assert.equal(await page.locator(".cfr-current-note").isVisible(), false);
  const popup = await context.newPage();
  await popup.goto(popupUrl.href);
  const links = popup.locator("article a");
  await links.nth(1).waitFor();
  assert.match(await links.first().innerText(), /40A/);
  const starFill = label => popup.getByLabel(label, { exact: true }).locator("svg").evaluate(svg => getComputedStyle(svg).fill);
  assert.equal(await starFill("Unstar note"), "rgb(255, 208, 121)");
  assert.equal(await starFill("Star note"), "none");
  const settings = popup.getByRole("button", { name: "Settings", exact: true });
  const localData = popup.getByText("Local data");
  assert.equal(await localData.isVisible(), false);
  await settings.click();
  await localData.waitFor();
  const switches = popup.getByRole("switch");
  assert.deepEqual(await switches.evaluateAll(list => list.map(input => input.checked)), [false, false]);
  await switches.first().check();
  await popup.reload();
  await settings.click();
  await popup.locator('input[name="runInBackground"]:checked').waitFor();
  assert.equal(await switches.last().isChecked(), false);

  const readData = () => popup.evaluate(() => chrome.storage.local.get(null));
  await popup.evaluate(() => chrome.storage.local.set({
    "template:C++": "// Starter", "cases:40A": ["1\n2", ""],
    language: "C++", compilerLabel: "GNU C++20", programTypeId: "GNU C++20",
  }));
  const original = await readData();
  await popup.evaluate(() => chrome.storage.local.set({ lastTestHashes: { code: "abc", input: "xyz" } }));
  const download = popup.waitForEvent("download");
  await popup.getByRole("button", { name: "Export" }).click();
  const file = await download;
  const buffer = Buffer.from(await Bun.file(await file.path()).arrayBuffer());
  const backup = JSON.parse(buffer);
  assert.deepEqual(backup.data, original);
  const chooseBackup = async contents => {
    const chooser = popup.waitForEvent("filechooser");
    await popup.getByRole("button", { name: "Import" }).click();
    await (await chooser).setFiles({ name: file.suggestedFilename(), mimeType: "application/json", buffer: contents });
  };
  await popup.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({ "template:C++": "newer", "draft:4A:Python": "keep me" });
  });
  const local = await readData();
  backup.data["note:40A"].path = "@example.com";
  await chooseBackup(Buffer.from(JSON.stringify(backup)));
  await popup.getByText(/Invalid Codeforces backup/).waitFor();
  assert.deepEqual(await readData(), local);
  await chooseBackup(buffer);
  await popup.getByRole("button", { name: "Cancel" }).click();
  await popup.getByText("Import cancelled.").waitFor();
  assert.deepEqual(await readData(), local);
  await chooseBackup(buffer);
  await popup.getByRole("button", { name: "Import data" }).click();
  await popup.getByText(/Data imported/).waitFor();
  assert.equal(await switches.first().isChecked(), true);
  await popup.getByRole("button", { name: "Close settings" }).click();
  assert.equal(await localData.isVisible(), false);
  assert.deepEqual(await readData(), { ...local, ...original });
  await links.nth(1).waitFor();

  await popup.getByLabel("Sort notes").selectOption("new");
  assert.match(await links.first().innerText(), /40B/);
  await popup.getByLabel("Filter notes").selectOption("dp");
  assert.equal(await links.count(), 1);
  await popup.getByLabel("Search notes").fill("Keep <script>");
  assert.equal(await links.count(), 1);
  assert.equal(await popup.locator("article script").count(), 0);
  const opened = context.waitForEvent("page");
  await links.click();
  const reopened = await opened;
  await reopened.locator(".cfr-current-note [role=status]", { hasText: "Saved locally" }).waitFor();
  const reopenedText = reopened.getByLabel("Problem note", { exact: true });
  assert.equal(await reopenedText.inputValue(), note);
  await reopenedText.fill(note + " updated");
  await popup.evaluate(async () => {
    const key = "note:40A";
    const data = await chrome.storage.local.get(key);
    await chrome.storage.local.set({ [key]: { ...data[key], text: "Other tab", updated: Date.now() } });
  });
  const keep = reopened.getByText("Keep my edit");
  await keep.waitFor();
  assert.equal(await reopenedText.inputValue(), note + " updated");
  reopened.once("dialog", d => d.accept());
  await keep.click();
  await popup.locator("article p", { hasText: note + " updated" }).waitFor();
  reopened.once("dialog", d => d.accept());
  await reopened.getByText("Delete note").click();
  await popup.getByText("No matching notes.").waitFor();
  assert.equal(await reopened.locator(".cfr-current-note details").isVisible(), false);
} finally {
  await context.close();
}
