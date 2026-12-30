import { icon, template } from "../icons.js" with { type: "macro" };
import { setupCases } from "./cases.js";
import { setupHandoff } from "../submissions/handoff.js";
import { setupNotes } from "../notes/notes.js";
import { setupSplit } from "./split.js";
import { parseProblemPath } from "./problem.js";

const statement = document.querySelector("#pageContent .problem-statement");
const route = parseProblemPath(location.pathname);
if (statement && route && !document.getElementById("cfr-workspace")) {
  mount(statement, route);
}

async function mount(statement, { contest, index, id }) {
  const root = document.createElement("div");
  root.id = "cfr-workspace";
  root.ariaBusy = "true";
  root.innerHTML = template("src/workspace/workspace.html");
  const find = selector => root.querySelector(selector);
  find(".cfr-logo img").src = chrome.runtime.getURL("assets/icons/icon48.png");
  find(".cfr-id").textContent = id;
  setupNavigation(root, contest, index);
  addLastSubmissions(root);
  const cases = setupCases(root, statement, id);
  setupSplit(root);
  let getSolution;
  const title = statement.querySelector(".header .title")?.textContent.trim().replace(/^[\w-]+\.\s*/, "") || id;
  const { meta, details } = problemMeta(contest, index);
  setupProblemTabs(root, { id, title, details, getSolution: () => getSolution?.() });

  // Move the original nodes so Codeforces keeps its MathJax, diff and copy handlers.
  const holder = statement.closest(".problemindexholder") || statement;
  const header = statement.querySelector(".header");
  const timeLimit = header?.querySelector(".time-limit");
  const warning = [...document.querySelectorAll("#sidebar .sidebox.highlight-blue > .caption + div")]
    .find(box => /time limit|execution time|ограничени[ея] по времени|время (выполнения|работы)/i.test(box.textContent));
  const timeHelp = timeLimit && warning
    ? createHelp("Judging time adjustment", "cfr-time-help", warning.textContent.trim())
    : [];
  const marker = document.createComment("Codeforces problem");
  const open = document.createElement("button");
  open.id = "cfr-open";
  open.textContent = "Switch To New UI";
  function showWorkspace() {
    holder.replaceWith(marker);
    find(".cfr-description").append(holder);
    timeLimit?.append(...timeHelp);
    header?.append(meta);
    root.hidden = false;
    open.hidden = true;
  }
  find("#cfr-original").onclick = () => {
    for (const node of timeHelp) node.remove();
    meta.remove();
    marker.replaceWith(holder);
    root.hidden = true;
    open.hidden = false;
    open.focus();
  };
  open.onclick = () => {
    showWorkspace();
    find("#cfr-original").focus();
  };
  document.body.append(root, open);
  showWorkspace();

  try {
    const { setupEditor } = await import(chrome.runtime.getURL("editor.js"));
    getSolution = await setupEditor(root, id);
    setupHandoff(root, { id, getSolution, ...cases });
    root.removeAttribute("aria-busy");
  } catch (error) {
    find(".cfr-saved").textContent = "Editor unavailable · reload this page";
    console.error("Codeforces Redesigned", error);
  }
}

function addLastSubmissions(root) {
  const table = document.querySelector('#sidebar .sidebox table.rtable:has(a[href*="/submission/"])')?.cloneNode(true);
  if (!table) {
    root.querySelector(".cfr-show-submissions").remove();
    return;
  }
  table.className = "cfr-submissions";
  table.ariaLabel = "Last submissions";
  for (const link of table.querySelectorAll("a[href]")) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  root.querySelector("#cfr-history").append(table);
}

function setupProblemTabs(root, problem) {
  const tabs = root.querySelectorAll(".cfr-left .cfr-bar button");
  const description = root.querySelector(".cfr-show-description");
  const notes = root.querySelector(".cfr-notes");
  const notepad = root.querySelector(".cfr-notepad");
  function show(tab) {
    if (tab === notes && !notepad.firstChild) setupNotes(notepad, problem);
    if (!notepad.hidden) notepad.querySelector("details").open = false;
    for (const button of tabs) {
      button.ariaPressed = String(button === tab);
      root.querySelector("#" + button.getAttribute("aria-controls")).hidden = button !== tab;
    }
  }
  for (const tab of tabs) {
    tab.onclick = event => {
      if (tab === notes && !notepad.hidden) {
        show(description);
        description.focus();
      } else if (event.isTrusted) show(tab);
    };
  }
  if (location.hash === "#cfr-note") show(notes);
}

function createHelp(label, id, text) {
  const help = document.createElement("button");
  help.type = "button";
  help.ariaLabel = label;
  help.innerHTML = icon("circle-question-mark");
  help.setAttribute("aria-describedby", id);
  const tip = document.createElement("div");
  tip.id = id;
  tip.role = "tooltip";
  tip.textContent = text;
  return [help, tip];
}

function setupNavigation(root, contest, index) {
  const find = selector => root.querySelector(selector);
  const archive = location.pathname.startsWith("/problemset/");
  const base = archive ? "/problemset" : location.pathname.split("/problem/")[0];
  const round = archive ? "/contest/" + contest : base;
  const menu = [...document.querySelectorAll("#pageContent .second-level-menu a[href]")].filter(a => a.origin === location.origin);
  const link = suffix => menu.find(a => a.pathname === base + suffix);
  const materials = [...document.querySelectorAll("#sidebar .sidebar-menu a[href]")].filter(a =>
    a.origin === location.origin && a.textContent.trim() && !a.getAttribute("href").startsWith("#")
  );
  const tutorial = materials.find(a => /tutorial|editorial|разбор/i.test(a.textContent + " " + a.title));
  const profile = document.querySelector('#header a[href^="/profile/"]');
  const enter = document.querySelector('#header a[href^="/enter"]');
  find(".cfr-list").textContent = archive ? "Problemset" : "Contest";
  find(".cfr-list").href = base;
  const back = find(".cfr-back");
  if (window.navigation?.canGoBack) back.onclick = () => history.back();
  else back.remove();
  const status = link("/status")?.href ?? base + "/status";
  const my = link("/my")?.href ?? (profile && (archive
    ? `/problemset/status/${contest}/problem/${index}?my=on`
    : `${base}/my?problem=${index}`));
  if (my) find(".cfr-status span").textContent = "My submissions";
  find(".cfr-status").title = find(".cfr-status span").textContent;
  if (profile) find(".cfr-profile").textContent = profile.textContent.trim() || "Profile";
  for (const [selector, href] of [
    [".cfr-test", link("/customtest")?.href ?? base + "/customtest"],
    [".cfr-submit", link("/submit")?.href ?? base + "/submit"],
    [".cfr-status", my ?? status],
    [".cfr-editorial", tutorial?.href],
    [".cfr-profile", profile?.href],
  ]) {
    const action = find(selector);
    if (!href) { action.remove(); continue; }
    action.href = href;
    action.target = "_blank";
    action.rel = "noopener";
  }
  if (enter && !profile) {
    const submit = find(".cfr-submit");
    submit.href = enter.href;
    submit.textContent = "Sign in to submit";
    submit.title = "Sign in on Codeforces, then reload this problem";
    submit.className = "cfr-signin";
  }

  const links = find("#cfr-links");
  function addLink(text, href) {
    const a = document.createElement("a");
    a.textContent = text;
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.onclick = () => links.hidePopover();
    links.append(a);
    return a;
  }
  function addHelp(action, frame, id, fallback) {
    const row = document.createElement("div");
    row.className = "cfr-contest-action";
    const text = frame?.querySelector("[data-page-url] > div:first-child")?.textContent.trim() || fallback;
    const [help, tip] = createHelp("About " + action.textContent, id, text);
    links.append(row);
    row.append(help, action, tip);
  }
  addLink("Contest home", round);
  if (my) addLink("All submissions", status);
  const virtual = document.querySelector('#sidebar form[method="get" i][action$="/virtual"], #sidebar a[href$="/virtual"]');
  if (virtual) {
    const action = addLink("Virtual participation", round + "/virtual");
    addHelp(action, virtual.closest(".ContestVirtualFrame, .sidebox"), "cfr-virtual-help",
      "Take part in a past contest under contest conditions. Use the archive if you have seen the problems before.");
  }
  const mashup = [...document.querySelectorAll("#sidebar .sidebox")].find(box =>
    /clone.*mashup|mashup.*clone/i.test(box.className) || /clone contest to mashup/i.test(box.querySelector(".caption")?.textContent)
  );
  const clone = mashup?.querySelector('input[type="submit"], input[type="button"], button') ?? mashup?.querySelector('a[href*="mashup" i]');
  if (clone) {
    const action = document.createElement("button");
    action.textContent = "Clone Contest to Mashup";
    action.disabled = clone.disabled;
    action.onclick = event => {
      if (!event.isTrusted) return;
      links.hidePopover();
      clone.click();
    };
    addHelp(action, mashup, "cfr-clone-help", "You can clone this contest to a mashup.");
  }
  for (const a of materials) addLink(a.textContent.trim(), a.href);
}

function problemMeta(contest, index) {
  const meta = document.createElement("div");
  meta.className = "cfr-meta";
  const tags = [...document.querySelectorAll("#sidebar .tag-box")].map(tag => tag.textContent.trim()).filter(Boolean);
  const rating = tags.find(tag => /^\*?\d+$/.test(tag));
  const topics = tags.filter(tag => tag !== rating);
  const details = { rating: rating?.replace("*", ""), tags: topics };
  const info = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Topics";
  info.append(summary);
  function display(score, names) {
    if (score) {
      const badge = document.createElement("span");
      badge.textContent = "Rating " + score;
      meta.prepend(badge);
    }
    for (const name of names) {
      const topic = document.createElement("span");
      topic.textContent = name;
      info.append(topic);
    }
  }
  display(details.rating, topics);
  const publicProblem = /^\/(?:problemset|contest)\//.test(location.pathname);
  if (publicProblem && (!rating || !topics.length)) {
    // Codeforces has no single-problem API. Only request the list on demand.
    const load = document.createElement("button");
    load.textContent = "Load missing details";
    load.onclick = async () => {
      load.disabled = true;
      load.textContent = "Loading…";
      try {
        const url = new URL("/api/problemset.problems", location.origin);
        if (topics.length) url.searchParams.set("tags", topics[0]);
        const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(10000) });
        const data = await response.json();
        const problem = data.result?.problems?.find(p => String(p.contestId) === contest && p.index === index);
        if (!problem) throw new Error("Unavailable");
        details.rating ??= problem.rating;
        if (!topics.length) details.tags = problem.tags ?? [];
        display(!rating && problem.rating, topics.length ? [] : details.tags);
        if (!problem.rating && !rating) load.textContent = "Unrated";
        else load.remove();
      } catch {
        load.textContent = "Unavailable · retry";
        load.disabled = false;
      }
    };
    info.append(load);
  }
  if (info.children.length > 1) meta.append(info);
  return { meta, details };
}
