export function setupCases(root, statement, id) {
  const panel = root.querySelector(".cfr-cases");
  const find = selector => panel.querySelector(selector);
  const list = find(".cfr-case-list");
  const values = find("#cfr-values");
  const [input, output] = values.querySelectorAll("pre");
  const custom = find("textarea");
  const add = find(".cfr-add");
  const casesTab = find(".cfr-testcases");
  const resultTab = find(".cfr-result-tab");
  const result = find(".cfr-result");
  const collapse = find(".cfr-collapse");
  const key = "cases:" + id;
  const samples = [];
  for (const block of statement.querySelectorAll(".sample-test .input")) {
    const source = block.querySelector("pre");
    const expected = block.nextElementSibling?.matches(".output") && block.nextElementSibling.querySelector("pre");
    if (source && expected) samples.push([source, expected].map(pre => pre.dataset.content ?? pre.innerText));
  }

  let saved = [];
  let current = 0;
  let timer;
  function expand(open) {
    panel.classList.toggle("cfr-collapsed", !open);
    collapse.ariaExpanded = String(open);
  }
  function showResult(show) {
    result.hidden = !show;
    values.hidden = list.hidden = add.hidden = show;
    resultTab.ariaPressed = String(show);
    casesTab.ariaPressed = String(!show);
    expand(true);
  }
  function report(text, isError = false) {
    result.textContent = text;
    result.classList.toggle("cfr-error", isError);
    showResult(true);
  }
  function getCase() {
    return { label: list.children[current]?.textContent ?? "Custom", input: samples[current]?.[0] ?? custom.value };
  }
  function showOutput(test, value) {
    const timing = value.match(/(?:^|\n)={3,}[ \t]*\n(Used:[^\n]+)\s*$/i);
    const outputText = timing ? value.slice(0, timing.index) : value;
    result.classList.remove("cfr-error");
    result.replaceChildren();
    for (const [label, text] of [
      [test.label + " · Input", test.input || "(Empty input)"],
      ["Output", outputText || "(No output)"],
    ]) {
      const header = document.createElement("strong");
      header.textContent = label;
      const block = document.createElement("pre");
      block.textContent = text;
      result.append(header, block);
    }
    if (timing) result.append(timing[1]);
    result.scrollTop = 0;
  }

  function save() {
    clearTimeout(timer);
    timer = undefined;
    chrome.storage.local.set({ [key]: saved }).catch(() =>
      report("Custom cases couldn’t be saved. Copy your input before leaving.", true)
    );
  }
  function select(index) {
    current = index;
    for (const [i, tab] of [...list.children].entries()) tab.ariaPressed = String(i === index);
    const sample = samples[index];
    values.classList.toggle("cfr-edit-input", !sample);
    if (sample) {
      [input.textContent, output.textContent] = sample;
      input.scrollTo(0, 0);
      output.scrollTo(0, 0);
    } else {
      custom.value = saved[index - samples.length];
    }
  }
  function render(index) {
    list.replaceChildren();
    for (let i = 0; i < samples.length + saved.length; i++) {
      const tab = document.createElement("button");
      const isCustom = i >= samples.length;
      if (isCustom) tab.className = "cfr-custom";
      tab.textContent = isCustom ? "Custom " + (i - samples.length + 1) : "Case " + (i + 1);
      tab.onclick = () => {
        select(i);
        if (isCustom) custom.focus();
      };
      list.append(tab);
    }
    select(index);
    if (index > 0) list.children[index].scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  add.disabled = true;
  if (samples.length) render(0);
  chrome.storage.local.get(key).then(data => {
    saved = data[key]?.length ? data[key] : [""];
    render(current);
    add.disabled = false;
  }).catch(() => report("Custom cases are unavailable. Reload the extension to retry.", true));

  add.onclick = () => {
    saved.push("");
    render(samples.length + saved.length - 1);
    custom.focus();
    save();
  };
  find(".cfr-delete-case").onclick = () => {
    if (custom.value && !confirm("Delete this custom test case?")) return;
    saved.splice(current - samples.length, 1);
    if (!saved.length) saved.push("");
    render(Math.min(current, samples.length + saved.length - 1));
    save();
  };
  custom.oninput = () => {
    saved[current - samples.length] = custom.value;
    clearTimeout(timer);
    timer = setTimeout(save, 350);
  };
  custom.onblur = () => { if (timer) save(); };
  window.addEventListener("pagehide", () => { if (timer) save(); });
  resultTab.onclick = () => showResult(true);
  casesTab.onclick = () => showResult(false);
  collapse.onclick = () => expand(collapse.ariaExpanded !== "true");
  return { getCase, report, showOutput };
}
