export function setupHandoff(root, { id, getSolution, getCase, report, showOutput }) {
  const submit = root.querySelector(".cfr-submit");
  const run = root.querySelector(".cfr-test");
  let opening = false;
  let requestId = 0;
  let activeCase;

  async function open(event, test) {
    event.preventDefault();
    if (!event.isTrusted || opening || root.hidden) return;
    requestId++;
    const solution = getSolution();
    if (!solution?.code.trim()) return report("Write some code first.", true);
    opening = true;
    try {
      const action = test ? "customtest" : "submit";
      activeCase = test ? getCase() : null;
      const task = { ...solution, id, action, requestId, input: activeCase?.input };
      report(test ? `Running ${activeCase.label}… Check the Codeforces tab for prompts.`
        : "Check the new Codeforces tab. If asked to sign in, return here and try again.");
      const ok = await chrome.runtime.sendMessage({ type: "cfr-open", task });
      if (!ok) report("Could not open Codeforces. Refresh the problem and try again.", true);
    } catch {
      report("Could not open Codeforces. Refresh the problem and try again.", true);
    } finally {
      opening = false;
    }
  }

  run?.addEventListener("click", event => open(event, true));
  submit?.addEventListener("click", event => open(event, false));
  if (submit) root.addEventListener("keydown", event => {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) ||
        event.repeat || event.isComposing || !event.target.closest(".cm-content")) return;
    event.stopPropagation();
    open(event, false);
  }, true);
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type !== "cfr-status" || message.requestId !== requestId) return;
    if (activeCase && typeof message.output === "string") {
      showOutput(activeCase, message.output);
      reply(true);
    } else report(message.text, message.error);
  });
}
