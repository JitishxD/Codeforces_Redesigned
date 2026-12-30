// A stopped worker discards pending actions. Never replay them after a restart.
const pending = new Map();
const lifetime = 20_000;

chrome.tabs.onRemoved.addListener(id => {
  for (const [target, request] of pending) {
    if (id === target || id === request.from) pending.delete(target);
  }
});

async function openForm(task, sender) {
  const problem = new URL(sender.url);
  const route = problem.pathname.match(/^\/(?:(problemset)\/problem\/(\d+)|((?:group\/[\w-]+\/)?(?:contest|gym)\/(\d+))\/problem)\/([\w-]+)\/?$/);
  if (!route || !["submit", "customtest"].includes(task.action) || !task.code.trim()) return false;
  const [, archive, contestId, contestPath, localId, index] = route;
  const contest = contestId ?? localId;
  if (task.id !== contest + index) return false;

  const url = new URL(`/${archive ?? contestPath}/${task.action}`, problem.origin);
  if (task.action === "submit") {
    url.searchParams.set(archive ? "submittedProblemCode" : "submittedProblemIndex", archive ? task.id : index);
  }
  url.hash = "cfr-" + crypto.randomUUID();
  // Stage the request before navigation so even cached pages cannot race it.
  const settings = task.action === "customtest"
    ? await chrome.storage.local.get(["runInBackground", "closeRunTab"]).catch(() => ({})) : {};
  const tab = await chrome.tabs.create({
    windowId: sender.tab.windowId, openerTabId: sender.tab.id, url: "about:blank",
    active: settings.runInBackground !== true,
  });
  const target = tab.id;
  try {
    pending.set(target, {
      task: { ...task, contest, index, problem: problem.href, closeRunTab: settings.closeRunTab === true },
      url: url.href, expires: Date.now() + lifetime, from: sender.tab.id, document: sender.documentId,
    });
    setTimeout(() => pending.delete(target), lifetime);
    await chrome.tabs.update(target, { url: url.href });
    return true;
  } catch {
    pending.delete(target);
    return false;
  }
}

async function claimForm(sender) {
  const request = pending.get(sender.tab.id);
  pending.delete(sender.tab.id);
  if (!request || request.url !== sender.url || request.expires < Date.now()) return;
  const result = await chrome.tabs.sendMessage(sender.tab.id,
    { type: "cfr-fill", task: request.task, from: request.from }, { documentId: sender.documentId })
    .catch(() => request.task.action === "customtest" && {
      text: "The Custom Test tab closed before returning output. Run the case again.", error: true,
    });
  if (!result) return;
  const displayed = await chrome.tabs.sendMessage(request.from,
    { type: "cfr-status", requestId: request.task.requestId, ...result }, { documentId: request.document });
  if (displayed && request.task.closeRunTab) {
    const safe = await chrome.tabs.sendMessage(sender.tab.id, { type: "cfr-can-close" }, { documentId: sender.documentId });
    if (safe) await chrome.tabs.remove(sender.tab.id);
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab || sender.frameId !== 0 || sender.origin !== "https://codeforces.com") return;
  if (message.type === "cfr-ready") {
    claimForm(sender).catch(() => {}); // Either tab can close during handoff.
  } else if (message.type === "cfr-back" && message.from === sender.tab.openerTabId && message.from != null) {
    chrome.tabs.update(message.from, { active: true }).then(() => reply(true), () => reply(false));
    return true;
  } else if (message.type === "cfr-open") {
    openForm(message.task, sender).then(reply, () => reply(false));
    return true;
  }
});
