import { icon } from "../icons.js" with { type: "macro" };

const storage = chrome.storage.local;

// Keep pin changes independent from a note being edited in another tab.
export function pinNote(button, id, pinned) {
  button.ariaPressed = String(pinned);
  button.ariaLabel = pinned ? "Unstar note" : "Star note";
  button.title = button.ariaLabel;
  button.innerHTML = icon("star");
  button.onclick = async () => {
    const key = "note-pin:" + id;
    try {
      if (pinned) await storage.remove(key);
      else await storage.set({ [key]: true });
    } catch {
      button.textContent = "Retry";
    }
  };
}

export async function showNotebook(host) {
  host.innerHTML = `
    <input type="search" aria-label="Search notes" placeholder="Search notes, problems or tags">
    <div class="cfr-filters">
      <select aria-label="Filter notes"><option value="">All topics</option><option value="*">Starred only</option></select>
      <select aria-label="Sort notes">
        <option value="pins">Starred first</option><option value="recent">Recently updated</option>
        <option value="new">Newest first</option><option value="old">Oldest first</option>
      </select>
    </div>
    <p role="status">Loading notes…</p>
    <div class="cfr-entries"></div>`;
  const query = host.querySelector("input");
  const [filter, order] = host.querySelectorAll("select");
  const status = host.querySelector("p");
  const list = host.querySelector(".cfr-entries");
  let notes = [];

  function render() {
    const term = query.value.toLowerCase().trim();
    const results = notes.filter(note => {
      if (filter.value === "*" && !note.pinned) return false;
      if (filter.value && filter.value !== "*" && !note.tags.includes(filter.value)) return false;
      return !term || [note.id, note.title, note.text, ...note.tags].some(s => s.toLowerCase().includes(term));
    });
    results.sort((a, b) => {
      if (order.value === "pins" && a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (order.value === "new") return b.created - a.created;
      if (order.value === "old") return a.created - b.created;
      return b.updated - a.updated;
    });
    status.textContent = !notes.length ? "Open Notes on a problem to save your first idea."
      : !results.length ? "No matching notes." : results.length + (results.length === 1 ? " note" : " notes");
    list.replaceChildren();
    for (const note of results) {
      const card = document.createElement("article");
      card.innerHTML = '<button></button><a target="_blank" rel="noopener"></a><p></p><small></small>';
      pinNote(card.querySelector("button"), note.id, note.pinned);
      const link = card.querySelector("a");
      link.href = "https://codeforces.com" + note.path + "#cfr-note";
      link.textContent = note.id + " · " + note.title;
      card.querySelector("p").textContent = note.text.slice(0, 180) || "Code snapshot";
      card.querySelector("small").textContent = [new Date(note.updated).toLocaleDateString(), note.rating, ...note.tags].filter(Boolean).join(" · ");
      list.append(card);
    }
  }
  query.oninput = filter.onchange = order.onchange = render;
  async function load() {
    try {
      // Avoid reading every source draft and snapshot into the popup.
      const keys = await storage.getKeys();
      const data = await storage.get(keys.filter(k => k.startsWith("note:") || k.startsWith("note-pin:")));
      notes = Object.keys(data).filter(k => k.startsWith("note:")).map(k => {
        const note = data[k];
        note.pinned = !!data["note-pin:" + note.id];
        return note;
      });
      const selected = filter.value;
      filter.length = 2;
      for (const tag of [...new Set(notes.flatMap(n => n.tags))].sort()) filter.add(new Option(tag, tag));
      filter.value = selected;
      render();
    } catch {
      status.textContent = "Couldn’t load local notes. Reopen the notebook to retry.";
    }
  }
  await load();
  return load;
}
