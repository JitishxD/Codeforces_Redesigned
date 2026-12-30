import { matchCompiler } from "../editor/compilers.js";

if (location.hash.startsWith("#cfr-")) {
  chrome.runtime.onMessage.addListener(function receive(message, sender, reply) {
    if (message.type !== "cfr-fill") return;
    chrome.runtime.onMessage.removeListener(receive);
    history.replaceState(history.state, "", location.pathname + location.search);
    prepareForm(message.task, reply, message.from).catch(() => reply({
      text: "Could not verify the Codeforces form. Please complete it manually.", error: true,
    }));
    return true;
  });
  chrome.runtime.sendMessage({ type: "cfr-ready" }).catch(() => {});
}

function fill(field, value, previous) {
  if (!field || field.matches(":disabled") || value == null) return false;
  if (field.value === value) return true;
  if (field instanceof HTMLSelectElement) {
    if (![...field.options].some(option => option.value === value && !option.matches(":disabled"))) return false;
  } else if ((field.value && field.value !== previous) || field.readOnly) return false;
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return field.value === value;
}

async function testHashes(code, input) {
  async function hash(value) {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
  }
  return { code: await hash(code), input: await hash(input) };
}

// Codeforces can restore either field from the last Run, even on another problem.
async function isLastTest({ code, ace, input }) {
  if (code && ace && code !== ace) return false;
  const { lastTestHashes } = await chrome.storage.local.get("lastTestHashes").catch(() => ({}));
  if (!lastTestHashes) return false;
  const restored = await testHashes(code || ace, input);
  return (!(code || ace) || restored.code === lastTestHashes.code) &&
    (!input || restored.input === lastTestHashes.input);
}

function controls(task) {
  const select = document.querySelector('#pageContent select[name="programTypeId"], select#customTestLanguage') ??
    document.querySelector('select[name="programTypeId"]');
  const scope = select?.form ?? document.querySelector("#pageContent") ?? document.body;
  const source = scope.querySelector('textarea[name="source"], textarea[name="sourceCode"], textarea#sourceCodeTextarea, textarea#sourceCode, textarea#customTestSource');
  const ace = scope.querySelector("#editor.ace_editor, .ace_editor:not(#input):not(#stdin)");
  const stdin = scope.querySelector('textarea[name="input"], textarea#input, textarea#stdin, textarea[name="stdin"], textarea#customTestInput') ??
    scope.querySelector('textarea[placeholder*="input" i]');
  const problem = scope.querySelector('[name="submittedProblemCode"], [name="submittedProblemIndex"]');
  const expected = problem?.name === "submittedProblemCode" ? task.id : task.index;
  const compiler = select && matchCompiler(select, task);
  return { scope, select, source, ace, stdin, problem, expected, compiler };
}

function submitButton(scope, run) {
  const buttons = [...scope.querySelectorAll('button, input[type="submit"], input[type="button"]')].filter(button => {
    if (button.matches(':disabled, [aria-disabled="true"]') || !button.getClientRects().length) return false;
    const caption = (button.textContent || button.value).trim();
    if (run && !/^(run( (code|test|program))?|запустить|выполнить)$/i.test(caption) &&
        !/^run(-?button)?$/i.test(button.id)) return false;
    if (!run && !/^(submit( code| solution)?|отправить( решение)?|отослать)$/i.test(caption)) return false;
    if (run && (button.type === "button" || !button.form)) return true;
    const form = button.form;
    if (button.type !== "submit" || form !== scope || form.method !== "post" ||
        button.formNoValidate || (button.hasAttribute("formmethod") && button.formMethod !== "post")) return false;
    const target = new URL(button.getAttribute("formaction") ?? form.action, location.href);
    return target.origin === location.origin && target.pathname === location.pathname;
  });
  if (buttons.length === 1) return buttons[0];
}

async function runTest(button, output, fields, task) {
  // Codeforces writes textarea.value without dispatching an input event.
  const { stdin, select, compiler } = fields;
  const deadline = Date.now() + 25000;
  let previous = "";
  output.value = "";
  button.click();
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 250));
    if (stdin.value !== task.input || select.value !== compiler.value) {
      return { text: "The input or compiler changed. Run the case again.", error: true };
    }
    const value = output.value;
    if (/\n={3,}\s*\nUsed:/i.test(value) || (value && value === previous && !button.disabled &&
        !/^(?:running|compiling|waiting|testing|in queue|judging)(?:[. …]*| for judgement[. …]*)$/i.test(value.trim()))) {
      return { output: value };
    }
    previous = value;
  }
  return { text: "No completed output yet. Check the Codeforces Custom Test tab.", error: true };
}

async function prepareForm(task, reply, from) {
  const run = task.action === "customtest";
  const ready = () => {
    const { compiler, source, ace, stdin, problem, expected } = controls(task);
    if (!compiler || (!source && !ace)) return false;
    if (run) return stdin && stdin !== source;
    return problem && (!problem.options || [...problem.options].some(option => option.value === expected));
  };
  // Codeforces can insert the compiler and problem options after the form itself.
  if (!ready()) await new Promise(resolve => {
    const observer = new MutationObserver(() => { if (ready()) finish(); });
    const timer = setTimeout(finish, 3500);
    function finish() {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    }
    observer.observe(document.querySelector("#pageContent") ?? document.body, { childList: true, subtree: true });
  });

  const code = task.code.replace(/\r\n?/g, "\n");
  const lastTestHashes = run && await testHashes(code, task.input);
  const { scope, select, source, ace, stdin, problem, expected, compiler } = controls(task);
  const checks = [];
  const aceReady = type => !ace || !ace.dispatchEvent(
    new CustomEvent(type, { detail: code, bubbles: true, cancelable: true }));
  // A problem or compiler change can clear a restored draft in the native editor.
  const conflict = source?.value && source.value !== code;
  let previous, offerRestore = false, cancelled = false;
  if (run && compiler && stdin && stdin !== source && (source || ace)) {
    previous = { language: select.value, code: source?.value, input: stdin.value };
    ace?.addEventListener("cfr-saved-ace", event => { previous.ace = event.detail; }, { once: true });
    if (!aceReady("cfr-save-ace") || (ace && typeof previous.ace !== "string")) checks.push("source");
    else if (conflict || (previous.ace && previous.ace !== code) || (stdin.value && stdin.value !== task.input)) {
      const known = await isLastTest(previous);
      if (source?.value !== previous.code || stdin.value !== previous.input || select.value !== previous.language) {
        checks.push("custom test");
      } else if (!known) {
        offerRestore = confirm(`Codeforces restored a different test. Use the code and input from ${task.id} instead? You can restore the previous test in this tab.`);
        cancelled = !offerRestore;
      }
    }
  } else if ((!ace && !source) || conflict) {
    checks.push("source");
  }
  if (!cancelled && !checks.length && !aceReady("cfr-can-fill-ace")) checks.push("source");
  if (!cancelled && !checks.length) {
    if ((!run || problem) && !fill(problem, expected)) checks.push("problem");
    if (!fill(select, compiler?.value)) checks.push("compiler");
    if (!aceReady("cfr-fill-ace") || (source && !fill(source, code, previous?.code))) checks.push("source");
    if (run && (stdin === source || !fill(stdin, task.input, previous?.input))) checks.push("input");
  }

  // A native change handler can clear a field or disable the button after a selection.
  // Chrome pauses animation frames in background tabs.
  if (run && document.hidden) await new Promise(resolve => setTimeout(resolve, 0));
  else await new Promise(requestAnimationFrame);
  const button = submitButton(scope, run);
  const contest = scope.querySelector('input[name="contestId"]');
  const fields = controls(task);
  const verified = !cancelled && !checks.length && button && fields.select === select && fields.compiler === compiler &&
    fields.source === source && fields.ace === ace && fields.stdin === stdin && fields.problem === problem &&
    select.value === compiler.value &&
    aceReady("cfr-check-ace") &&
    (!source || source.value === code) && (!problem || problem.value === expected) &&
    (!contest?.value || contest.value === task.contest) && (!run || stdin.value === task.input) &&
    ![...scope.querySelectorAll('input[type="file"]')].some(input => input.files.length) &&
    !scope.querySelector('[name="cf-turnstile-response"], [name="g-recaptcha-response"], .cf-turnstile, .g-recaptcha') &&
    (!select.form || select.form.checkValidity());

  const text = cancelled ? "Run cancelled. The previous Codeforces test was kept."
    : checks.length ? "Please check " + checks.join(", ") + " on Codeforces. Existing text was kept."
    : verified ? (run ? "Starting the custom test on Codeforces." : "Sending the solution through Codeforces.")
    : "Review and confirm the form on Codeforces.";
  const note = document.createElement("div");
  note.role = "status";
  note.style.cssText = "background:#20252b;color:white;padding:12px;text-align:center;font:14px system-ui";
  const link = document.createElement("a");
  link.href = task.problem;
  link.textContent = "Back to " + task.id;
  if (run) link.onclick = async event => {
    if (!event.isTrusted || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const focused = await chrome.runtime.sendMessage({ type: "cfr-back", from }).catch(() => false);
    if (!focused) location.assign(task.problem);
  };
  link.style.color = "#80bfff";
  note.append(link, " · " + task.compilerLabel + " · " + text);
  if (offerRestore) {
    const restore = document.createElement("button");
    restore.textContent = "Restore previous test";
    restore.onclick = event => {
      if (!event.isTrusted || !confirm("Restore the previous code, compiler and input?")) return;
      fill(select, previous.language);
      if (source) fill(source, previous.code, source.value);
      aceReady("cfr-restore-ace");
      fill(stdin, previous.input, stdin.value);
      note.textContent = "Previous test restored.";
    };
    note.append(" ", restore);
  }
  document.body.prepend(note);
  if (run && verified) chrome.storage.local.set({ lastTestHashes }).catch(() => {});
  const output = run && verified && document.querySelector("textarea#customTestOutput");
  if (output) {
    if (task.closeRunTab && !offerRestore) {
      const close = (message, sender, reply) => { if (message.type === "cfr-can-close") reply(true); };
      chrome.runtime.onMessage.addListener(close);
      document.addEventListener("input", event => {
        if (event.isTrusted) chrome.runtime.onMessage.removeListener(close);
      }, true);
    }
    const result = await runTest(button, output, fields, task);
    reply(result);
    if (note.contains(link)) link.nextSibling.textContent = " · " + (result.text ?? "Test finished. Output is available in the original problem tab.");
  } else {
    reply({ text, error: !!checks.length });
    if (verified) button.click();
  }
}
