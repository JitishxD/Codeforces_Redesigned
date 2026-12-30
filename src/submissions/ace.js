// Only this small bridge needs access to Ace in the page's JS world.
if (location.hash.startsWith("#cfr-")) {
  let saved;
  function handle(event) {
    if (!event.target.matches?.(".ace_editor") || typeof event.detail !== "string") return;
    const ace = event.target.env?.editor ?? window.editor;
    const editor = ace?.getSession?.() ?? ace;
    if (!editor?.getValue) return;
    if (event.type === "cfr-save-ace") {
      saved = editor.getValue();
      event.target.dispatchEvent(new CustomEvent("cfr-saved-ace", { detail: saved }));
      return event.preventDefault();
    }
    if (event.type === "cfr-restore-ace" && saved !== undefined) {
      editor.setValue(saved, -1);
      return event.preventDefault();
    }
    const current = editor.getValue();
    if (!current || current === saved) {
      if (event.type === "cfr-can-fill-ace") return event.preventDefault();
      if (event.type === "cfr-fill-ace" && current !== event.detail) editor.setValue(event.detail, -1);
    }
    if (editor.getValue() === event.detail) event.preventDefault();
  }
  document.addEventListener("cfr-can-fill-ace", handle, { once: true });
  document.addEventListener("cfr-fill-ace", handle, { once: true });
  document.addEventListener("cfr-check-ace", handle, { once: true });
  if (location.pathname.endsWith("/customtest")) {
    document.addEventListener("cfr-save-ace", handle, { once: true });
    document.addEventListener("cfr-restore-ace", handle, { once: true });
  }
}
