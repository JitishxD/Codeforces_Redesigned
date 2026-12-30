import { pinNote, showNotebook } from "./notebook.js";
import { icon } from "../icons.js" with { type: "macro" };

const prompts = {
  Mistake: "What went wrong?\n\nWhat should I check next time?",
  Observation: "What pattern did I notice?\n\nWhen does it hold?",
  Insight: "What unlocked the solution?\n\nWhy does it work?",
  Template: "When to use this approach\n\nSteps\n\nComplexity",
  Editorial: "What did the editorial do differently?\n\nWhat can I reuse?",
};

export async function setupNotes(panel, { id, title, details: metadata, getSolution }) {
  panel.innerHTML = `
    <div class="cfr-note-actions">
      <button class="cfr-pin" disabled></button>
      <strong></strong>
      <button class="cfr-browse">All notes</button>
      <button class="cfr-note-close" aria-label="Close notes">${icon("x")}</button>
    </div>
    <section class="cfr-current-note">
      <div class="cfr-prompts"></div>
      <textarea disabled placeholder="Write your approach, tricky cases or reminders…" aria-label="Problem note"></textarea>
      <details hidden><summary></summary><pre tabindex="0"></pre></details>
      <div class="cfr-note-actions">
        <button class="cfr-snapshot" disabled>Save code snapshot</button>
        <button class="cfr-delete-note" disabled>Delete note</button>
        <button class="cfr-keep" hidden>Keep my edit</button>
        <span role="status">Loading…</span>
      </div>
    </section>
    <section class="cfr-notebook" hidden></section>`;
  const find = selector => panel.querySelector(selector);
  const current = find(".cfr-current-note");
  const notebook = find(".cfr-notebook");
  const text = find("textarea");
  const status = find('[role="status"]');
  const snapshot = find(".cfr-snapshot");
  const remove = find(".cfr-delete-note");
  const keep = find(".cfr-keep");
  const details = find("details");
  const pin = find(".cfr-pin");
  const browse = find(".cfr-browse");
  const key = "note:" + id;
  const codeKey = "note-code:" + id;
  const pinKey = "note-pin:" + id;
  const storage = chrome.storage.local;
  let created, timer, reload, lastSave;

  find("strong").textContent = id + " · " + title;
  find(".cfr-note-close").onclick = () => panel.parentElement.querySelector(".cfr-notes").click();
  browse.onclick = async event => {
    if (!event.isTrusted) return;
    details.open = false;
    current.hidden = !current.hidden;
    notebook.hidden = !current.hidden;
    browse.textContent = current.hidden ? "This problem" : "All notes";
    if (current.hidden) {
      if (reload) await reload();
      else reload = await showNotebook(notebook);
    } else text.focus();
  };

  function showCode(saved) {
    details.hidden = !saved;
    details.open = false;
    const summary = find("summary");
    const code = find("pre");
    summary.textContent = saved ? saved.language + " snapshot" : "";
    code.textContent = "";
    // Keep stored code out of the page DOM until the user opens the snapshot.
    summary.onclick = event => {
      if (event.isTrusted && !details.open) code.textContent = saved?.code ?? "";
    };
    details.ontoggle = () => { if (!details.open) code.textContent = ""; };
    snapshot.textContent = saved ? "Replace snapshot" : "Save code snapshot";
  }
  function restore(note) {
    created = note?.created;
    text.value = note?.text ?? "";
    pin.disabled = remove.disabled = !note;
    status.textContent = note ? "Saved locally" : "Local only";
  }
  try {
    const data = await storage.get([key, codeKey, pinKey]);
    restore(data[key]);
    showCode(data[codeKey]);
    pinNote(pin, id, !!data[pinKey]);
  } catch {
    status.textContent = "Couldn’t read your note. Reload to retry.";
    return;
  }
  storage.onChanged.addListener(changes => {
    if (changes[pinKey]) pinNote(pin, id, !!changes[pinKey].newValue);
    if (changes[codeKey]) showCode(changes[codeKey].newValue);
    const next = changes[key]?.newValue;
    if (changes[key] && (!next || next.updated !== lastSave) && text.value !== next?.text) {
      if (!timer && keep.hidden) restore(next);
      else {
        clearTimeout(timer);
        timer = null;
        keep.hidden = false;
        status.textContent = "Edited in another tab · autosave paused";
      }
    }
    if (reload && notebook.offsetParent && Object.keys(changes).some(k => /^note(:|-pin:)/.test(k))) reload();
  });

  async function save(solution) {
    if (!keep.hidden) return;
    clearTimeout(timer);
    timer = null;
    const note = {
      id, title, path: location.pathname, text: text.value, created: created ?? Date.now(), updated: Date.now(),
      ...metadata,
    };
    try {
      const data = { [key]: note };
      if (solution) data[codeKey] = { code: solution.code, language: solution.language };
      lastSave = note.updated;
      await storage.set(data);
      created = note.created;
      remove.disabled = pin.disabled = false;
      if (!timer) status.textContent = "Saved locally";
    } catch {
      status.textContent = "Save failed · copy your note";
    }
  }
  text.disabled = snapshot.disabled = false;
  text.focus();
  keep.onclick = event => {
    if (!event.isTrusted || !confirm("Replace the change from the other tab with this text?")) return;
    keep.hidden = true;
    save();
  };
  text.oninput = () => {
    if (!keep.hidden) return;
    status.textContent = "Saving…";
    clearTimeout(timer);
    timer = setTimeout(save, 350);
  };
  text.onblur = () => { if (timer) save(); };
  window.addEventListener("pagehide", text.onblur);
  for (const [name, template] of Object.entries(prompts)) {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => {
      text.value += (text.value ? "\n\n" : "") + template;
      text.oninput();
      text.focus();
    };
    find(".cfr-prompts").append(button);
  }
  snapshot.onclick = event => {
    if (!event.isTrusted || !keep.hidden) return;
    const solution = getSolution();
    if (!solution?.code.trim()) {
      status.textContent = "Enter code in the editor first";
      return;
    }
    if (details.hidden || confirm("Replace the saved code snapshot?")) save(solution);
  };
  remove.onclick = async event => {
    if (!event.isTrusted || !confirm("Delete this note and its saved code snapshot?")) return;
    try {
      await storage.remove([key, pinKey, codeKey]);
      keep.hidden = true;
      restore();
    } catch {
      status.textContent = "Delete failed";
    }
  };
}
