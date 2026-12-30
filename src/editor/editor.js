import { basicSetup, EditorView } from "codemirror";
import { EditorState } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentWithTab, isolateHistory } from "@codemirror/commands";
import { indentRange, indentUnit } from "@codemirror/language";
import { oneDark } from "@codemirror/theme-one-dark";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { compilerLanguage, fallbackCompilers, matchCompiler } from "./compilers.js";

const languages = {
  "C++": [cpp, `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here

    return 0;
}`],
  C: [cpp, `#include <stdio.h>

int main(void) {
    // Write your solution here

    return 0;
}`],
  Python: [python, `import sys
input = sys.stdin.readline

# Write your solution here
`],
  Java: [java, `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));

        // Write your solution here
    }
}`],
  JavaScript: [javascript, `const input = require("fs").readFileSync(0, "utf8").trim();

// Write your solution here
`],
};

function nativeCompilers() {
  const native = document.querySelector('select[name="programTypeId"]');
  return [...(native?.options ?? [])]
    .filter(option => option.value && option.text.trim() && !option.matches(":disabled"))
    .map(option => ({ value: option.value, label: option.text.trim(), selected: option.selected }));
}

function reindent(view) {
  const { state } = view;
  view.dispatch({ changes: indentRange(state, 0, state.doc.length), userEvent: "input.indent" });
  view.focus();
  return true;
}

export async function setupEditor(root, id) {
  const find = selector => root.querySelector(selector);
  const select = find(".cfr-tools select");
  const status = find(".cfr-saved");
  const cursor = find(".cfr-cursor");
  const key = name => `draft:${id}:${name}`;
  const keys = name => [key(name), `template:${name}`];
  const native = nativeCompilers();
  const names = new Set([...fallbackCompilers, ...native].map(item => compilerLanguage(item.label)));
  const settings = await chrome.storage.local.get(["language", "compilerLabel", "programTypeId"]).catch(() => ({}));
  if (settings.language) names.add(settings.language);
  const drafts = await chrome.storage.local.get([...names].flatMap(keys)).catch(() => null);
  const memory = drafts ?? {};

  function compiler() {
    const compilerLabel = select.selectedOptions[0].text;
    return { language: compilerLanguage(compilerLabel), programTypeId: select.value, compilerLabel };
  }

  function populate(list, preferred) {
    select.replaceChildren(...list.map(item => new Option(item.label, item.value)));
    const match = preferred.programTypeId && matchCompiler(select, preferred);
    const defaults = list.filter(item => !preferred.language || compilerLanguage(item.label) === preferred.language);
    const initial = defaults.find(item => item.selected) ?? defaults[0];
    if (match) select.value = match.value;
    else if (preferred.programTypeId && preferred.compilerLabel) {
      // Keep the draft attached to its compiler if a late or incomplete list omits it.
      select.add(new Option(preferred.compilerLabel, preferred.programTypeId, false, true));
    } else if (list === fallbackCompilers && (!preferred.language || preferred.language === "C++")) {
      select.value = "GNU C++20";
    } else if (initial) select.value = initial.value;
    select.title = select.selectedOptions[0].text;
  }
  populate(native.length ? native : fallbackCompilers, settings);
  if (!native.length) {
    // Stop as soon as Codeforces inserts its compiler list.
    const observer = new MutationObserver(records => {
      if (records.some(record => !root.contains(record.target))) syncNative();
    });
    const timeout = setTimeout(() => observer.disconnect(), 15000);
    async function syncNative() {
      const list = nativeCompilers();
      if (!list.length) return;
      observer.disconnect();
      clearTimeout(timeout);
      const extra = list.map(item => compilerLanguage(item.label)).filter(name => !names.has(name));
      if (extra.length && drafts) {
        try {
          Object.assign(memory, await chrome.storage.local.get(extra.flatMap(keys)));
        } catch {
          status.textContent = "Couldn’t load compiler drafts";
          return;
        }
      }
      populate(list, compiler());
    }
    observer.observe(document.querySelector("#sidebar") ?? document.querySelector("#body") ?? document.body, { childList: true, subtree: true });
    syncNative();
  }

  function showCursor(state) {
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    cursor.textContent = `Ln ${line.number}, Ch ${head - line.from + 1}`;
  }

  let name, defaultTemplate;
  const template = () => memory[`template:${name}`] ?? defaultTemplate;
  const format = find(".cfr-format");
  const failed = new Set();
  let timer, pending;
  function showSaveStatus() {
    if (!drafts) status.textContent = "Storage unavailable";
    else if (failed.has(name)) status.textContent = "Save failed · copy your code";
    else status.textContent = memory[key(name)] != null ? "Saved locally" : "";
  }
  async function flush() {
    if (!pending) return;
    clearTimeout(timer);
    const { name, doc } = pending;
    pending = null;
    memory[key(name)] = doc.toString();
    if (!drafts) return;
    try {
      await chrome.storage.local.set({ [key(name)]: memory[key(name)] });
      failed.delete(name);
    } catch {
      failed.add(name);
    }
    if (!pending && name === compiler().language) showSaveStatus();
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  function state() {
    name = compiler().language;
    const [grammar, starter] = Object.hasOwn(languages, name) ? languages[name] : [null, ""];
    defaultTemplate = starter;
    format.disabled = !grammar;
    const draft = memory[key(name)];
    showSaveStatus();
    const state = EditorState.create({
      doc: draft ?? template(),
      extensions: [
        basicSetup, oneDark, indentUnit.of("    "), keymap.of([indentWithTab]),
        grammar ? [grammar(), keymap.of([{ key: "Alt-Shift-f", run: reindent }])] : [],
        EditorView.contentAttributes.of({ "aria-label": "Solution editor" }),
        EditorView.domEventHandlers({ blur: () => { flush(); } }),
        EditorView.updateListener.of(update => {
          if (update.selectionSet || update.docChanged) showCursor(update.state);
          if (!update.docChanged) return;
          pending = { name, doc: update.state.doc };
          if (drafts) status.textContent = "Saving…";
          clearTimeout(timer);
          timer = setTimeout(flush, 350);
        }),
      ],
    });
    showCursor(state);
    return state;
  }

  const view = new EditorView({ parent: find(".cfr-editor"), state: state() });
  select.onchange = () => {
    flush();
    const choice = compiler();
    select.title = choice.compilerLabel;
    if (choice.language !== name) view.setState(state());
    chrome.storage.local.set(choice).catch(() => {
      status.textContent = "Language preference wasn’t saved";
    });
  };
  format.onclick = () => reindent(view);
  const expand = find(".cfr-expand");
  expand.onclick = () => {
    const expanded = root.classList.toggle("cfr-expanded");
    expand.ariaPressed = String(expanded);
    expand.ariaLabel = expand.title = expanded ? "Restore layout" : "Expand editor";
    view.focus();
  };
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.defaultPrevented && !dialog.open && expand.ariaPressed === "true") expand.click();
  });

  function replaceCode(text) {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: text },
      annotations: isolateHistory.of("full"),
    });
    view.focus();
  }
  find(".cfr-reset").onclick = () => {
    if (view.state.doc.toString() !== template() && confirm("Replace this draft with your starter template? You can undo this change.")) replaceCode(template());
  };
  const dialog = find(".cfr-template-dialog");
  const input = dialog.querySelector("textarea");
  const message = dialog.querySelector('[role="status"]');
  const save = find(".cfr-save-template");
  find(".cfr-template").onclick = () => {
    find("#cfr-template-title").textContent = name + " starter template";
    input.value = template();
    message.textContent = "";
    dialog.showModal();
    input.focus();
  };
  find(".cfr-use-code").onclick = () => { input.value = view.state.doc.toString(); };
  find(".cfr-default").onclick = () => { input.value = defaultTemplate; };
  find(".cfr-cancel").onclick = () => dialog.close();
  save.onclick = async () => {
    const text = input.value;
    const old = template();
    const storageKey = `template:${name}`;
    save.disabled = true;
    try {
      await chrome.storage.local.set({ [storageKey]: text });
      memory[storageKey] = text;
      dialog.close();
      if (view.state.doc.toString() === old && text !== old) replaceCode(text);
    } catch {
      message.textContent = "Couldn’t save the template. Try again.";
    } finally {
      save.disabled = false;
    }
  };
  dialog.onkeydown = event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      save.click();
    }
  };
  const copy = find(".cfr-copy");
  const label = copy.querySelector("span");
  let reset;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(view.state.doc.toString());
      label.textContent = "Copied";
    } catch {
      label.textContent = "Copy failed";
    }
    clearTimeout(reset);
    reset = setTimeout(() => { label.textContent = "Copy code"; }, 1800);
  };
  return () => ({ ...compiler(), code: view.state.doc.toString() });
}
