import { showNotebook } from "../notes/notebook.js";
import { parseProblemPath } from "../workspace/problem.js";

const storage = chrome.storage.local;
const format = "codeforces-redesigned-v1";
const fileInput = document.querySelector('input[type="file"]');
const dialog = document.querySelector("dialog");
const runSettings = ["runInBackground", "closeRunTab"];
const notebook = document.querySelector("main");
const preferences = document.querySelector("#preferences");
const settingsButton = document.querySelector("#settings");
settingsButton.onclick = () => {
  const open = preferences.hidden;
  preferences.hidden = !open;
  notebook.hidden = open;
  document.querySelector("h1").textContent = open ? "Settings" : "Notebook";
  settingsButton.ariaExpanded = String(open);
  settingsButton.ariaLabel = settingsButton.title = open ? "Close settings" : "Settings";
};

storage.get(runSettings).then(settings => {
  for (const input of document.querySelectorAll('[role="switch"]')) {
    input.checked = settings[input.name] === true;
    input.disabled = false;
    input.onchange = async () => {
      input.disabled = true;
      try {
        await storage.set({ [input.name]: input.checked });
      } catch {
        input.checked = !input.checked;
        report("Couldn’t save run settings. Try again.");
      }
      input.disabled = false;
    };
  }
}).catch(() => report("Couldn’t load run settings. Reopen the popup to retry."));

showNotebook(notebook).then(reload => {
  storage.onChanged.addListener(changes => {
    if (Object.keys(changes).some(k => /^note(:|-pin:)/.test(k))) reload();
    for (const key of runSettings) {
      if (changes[key]) document.querySelector(`[name="${key}"]`).checked = changes[key].newValue === true;
    }
  });
});

const isString = value => typeof value === "string";
const strings = value => Array.isArray(value) && value.every(isString);

function report(message) {
  document.querySelector('footer [role="status"]').textContent = message;
}

function validEntry([key, value]) {
  if (runSettings.includes(key)) return typeof value === "boolean";
  if (["language", "compilerLabel", "programTypeId"].includes(key)) return isString(value) && value.trim() !== "";
  if (/^(?:template|draft:\d[\w-]+):.+$/.test(key)) return isString(value);
  if (/^cases:\d[\w-]+$/.test(key)) return strings(value);
  if (/^note-pin:\d[\w-]+$/.test(key)) return value === true;
  if (/^note-code:\d[\w-]+$/.test(key)) return isString(value?.code) && isString(value.language);
  if (!key.startsWith("note:") || !isString(value?.path)) return false;
  const problem = parseProblemPath(value.path);
  return problem && problem.id === value.id && key === "note:" + value.id &&
    isString(value.title) && isString(value.text) && strings(value.tags) &&
    Number.isSafeInteger(value.created) && Number.isSafeInteger(value.updated) &&
    (value.rating == null || Number.isInteger(value.rating) || (isString(value.rating) && /^\d+$/.test(value.rating)));
}

document.querySelector("#export").onclick = async () => {
  try {
    const data = await storage.get(null);
    delete data.lastTestHashes;
    const entries = Object.entries(data);
    if (!entries.length) return report("No saved data to export yet.");
    if (!entries.every(validEntry)) return report("Some saved data has an unsupported format. Export cancelled.");
    const file = new Blob([JSON.stringify({ format, data })], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "codeforces-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    report("Download started. Keep the backup private.");
  } catch {
    report("Couldn’t export your data. Try again.");
  }
};

document.querySelector("#import").onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const [file] = fileInput.files;
  fileInput.value = "";
  if (!file) return;
  if (file.size > 2 * storage.QUOTA_BYTES) return report("This backup is too large to import.");
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    return report("Couldn’t read the file. Choose a JSON backup.");
  }
  const data = backup?.data;
  if (backup?.format !== format || !data || typeof data !== "object" || Array.isArray(data) ||
      !Object.entries(data).every(validEntry)) {
    return report("Invalid Codeforces backup. Nothing was imported.");
  }
  if (!Object.keys(data).length) return report("This backup is empty.");
  dialog.returnValue = "";
  dialog.addEventListener("close", async () => {
    if (dialog.returnValue !== "import") return report("Import cancelled.");
    try {
      await storage.set(data);
      report("Data imported. Refresh open problem tabs before editing.");
    } catch {
      report("Couldn’t import. Check available extension storage and try again.");
    }
  }, { once: true });
  dialog.showModal();
};
