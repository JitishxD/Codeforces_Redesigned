<img src="assets/icons/icon128.png" width="80" height="80" alt="">

# Codeforces Redesigned

Codeforces Redesigned is a Chrome extension that puts the problem statement, code editor and test cases in one dark workspace. Run samples, submit solutions and save notes on problems from the Codeforces problemset, contests, Gym and group contests.

<a id="contents"></a>

## **📑 INDEX**

* [**📋 Requirements**](#requirements)
* [**📦 Installation**](#installation)
  * [Build from source](#build-from-source)
  * [Load in Chrome](#load-in-chrome)
* [**🚀 Quick Start**](#quick-start)
  * [Open a problem](#open-a-problem)
  * [Run a test case](#run-a-test-case)
  * [Submit a solution](#submit-a-solution)
* [**⌨️ Controls and shortcuts**](#controls-and-shortcuts)
  * [Workspace](#workspace)
  * [Compilers and drafts](#compilers-and-drafts)
  * [Keyboard shortcuts](#keyboard-shortcuts)
* [**▶️ Run and Submit**](#run-and-submit)
  * [Test results](#test-results)
  * [Restored tests](#restored-tests)
* [**📝 Notes and storage**](#notes-and-storage)
  * [Problem notes](#problem-notes)
  * [Notebook](#notebook)
* [**⚙️ Settings reference**](#settings-reference)
  * [Run settings](#run-settings)
  * [Back up or restore your data](#back-up-or-restore-your-data)
* [**🛠️ Troubleshooting**](#troubleshooting)
* [**💻 Development**](#development)
  * [Run the tests](#run-the-tests)
  * [Project structure](#project-structure)
  * [Icons and fonts](#icons-and-fonts)
* [**❤️ Credits**](#credits)
* [**📄 License**](#license)

## Requirements

| What you want to do | What you need |
|---|---|
| Build the extension | [Bun](https://bun.sh/) and the project source |
| Use the workspace | Google Chrome with **Developer mode** enabled for unpacked extensions |
| Run code or submit a solution | A signed-in Codeforces account with access to the problem |
| Run the offline tests | Playwright’s Chromium or an existing Chrome for Testing executable |

## Installation

### Build from source

Open a terminal in the folder containing [package.json](package.json) and run these commands.

```sh
bun install --frozen-lockfile
bun run build
```

Bun and Tailwind CSS generate the Chrome extension in `dist/`.

### Load in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the **`dist/`** folder you just built.
3. Refresh any open Codeforces problem tabs.

Keep `dist/` in place while the extension is installed. [Chrome’s unpacked extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) shows where to find these controls.

<a id="solve-a-problem"></a>

## Quick Start

<a id="open-a-problem"></a>

### 1. Open a problem

Sign in to Codeforces and open [4A · Watermelon](https://codeforces.com/problemset/problem/4/A). If the problem was already open, refresh the tab. The statement appears on the left, with the editor and test cases on the right.

Choose a compiler above the editor and write your solution. **Saved locally** means you can return to the draft in the same Chrome profile.

<a id="run-a-test-case"></a>

### 2. Run a test case

1. Under **Test cases**, select a sample to see its input and expected output.
2. Click **Run**. The extension opens **Custom Test** in a new tab and sends your code and the selected input to Codeforces.
3. Click **Back to 4A** on the test page to return to the workspace. Compare **Test result** with the sample’s **Expected output**.

To try your own input, select **Custom 1** or click **+** to add another case. The extension saves custom cases separately for each problem.

<a id="submit-a-solution"></a>

### 3. Submit a solution

> **Submit sends a real solution to Codeforces.** In the solution editor, `Ctrl+Enter` or `Cmd+Enter` can submit immediately. Use **Run** to test a single input.

Check your compiler and code, then click **Submit**. Open **My submissions** or **Status** to see the verdict on Codeforces.

When Codeforces lists recent attempts, select **Last submissions** beside **My submissions** to see them in the left panel. Click a submission ID to open it in a new browser tab. Refresh the problem page to see new attempts.

[↑ Back to index](#contents)

## Controls and shortcuts

### Workspace

| Control | Action |
|---|---|
| Panel dividers | Drag to adjust the statement width or editor height. Double-click to reset that divider. |
| **Expand editor** | Fill the workspace with the editor. Click **Restore layout** to bring the panels back. |
| **Original view** | Show the original Codeforces page. Click **Switch To New UI** to return to the workspace. |
| **Materials** | Open contest links, tutorials, **Virtual participation** or **Clone Contest to Mashup** when available. Hover over or focus the **?** next to either action to read its explanation. |
| **Editorial** | Open the tutorial linked on the problem page. |
| **Time limit** | Hover over or focus the amber **?** to read Codeforces’ judging-time adjustment when one applies. |
| **Topics** | Reveal the problem tags. On public problems, **Load missing details** can fetch missing tags or the rating. |

**Load missing details** uses the [Codeforces problem list API](https://codeforces.com/apiHelp/methods#problemset.problems). The list can be large, so the extension requests it only when you click the button.

### Compilers and drafts

The editor uses the compiler list from the problem page when available. Otherwise, it offers choices such as **GNU C++20**, **PyPy**, **Java 21** and **Node.js**. Choose a specific version if Codeforces offers several.

The editor remembers your compiler and saves a separate draft for each problem and language. Switching from **GNU C++17** to **GNU C++20** keeps the same draft. Switching to **Python** opens a different one.

* **Template** edits the starter for the selected language. Choose **Use editor code** to start from your current solution, then **Save template** to use it on new problems.
* **Reset editor** asks before replacing your draft with the starter template. You can undo the change.
* **Copy code** copies the current solution to the clipboard.

### Keyboard shortcuts

| Shortcut | Where it works | Action |
|---|---|---|
| `Ctrl+Enter` / `Cmd+Enter` | Solution editor | Submit the solution to Codeforces. |
| `Ctrl+Enter` / `Cmd+Enter` | Template dialog | Save the template. |
| `Alt+Shift+F` | Solution editor | Reindent C, C++, Java, JavaScript or Python code. |
| `Esc` | Expanded editor | Restore the workspace layout. |
| `←` / `→` | Focused vertical divider | Adjust the problem width. |
| `↑` / `↓` | Focused horizontal divider | Adjust the editor height. |

Other languages use plain text in CodeMirror and still support drafts, templates, **Run** and **Submit**.

[↑ Back to index](#contents)

## Run and Submit

Both actions open a Codeforces form in a new tab. Only that tab at the expected URL can receive your code, and the one-time request expires after **20 seconds**. The extension checks the compiler, code, problem or input, and form controls before clicking the Codeforces button.

If Codeforces asks for verification, restores a conflicting draft or offers several matching compilers, review the form in the new tab. Use **Copy code** if you need to fill it manually.

### Test results

**Test result** shows the selected input, your program’s output and any timing information from Codeforces. If the output takes longer than **25 seconds**, check the **Custom Test** tab. The **Back to** link includes the problem ID and returns you to the original tab.

### Restored tests

Codeforces may restore a previous test when you switch problems. The extension recognizes the last run using locally stored hashes of the code and input. If Codeforces restores different text, you have two choices.

* **OK** runs the current case. **Restore previous test** brings back the earlier code, compiler and input in that tab.
* **Cancel** leaves the Codeforces form unchanged.

## Notes and storage

### Problem notes

Open **Notes** above the statement to record your approach. Choose a prompt such as **Mistake** or **Insight**, or write freely. Notes save automatically. Click the star to mark a note for review.

Use **Save code snapshot** to keep a copy of the current solution with the note. Editing your draft leaves the snapshot intact. **Replace snapshot** updates it after confirmation. **Delete note** removes the note, its star and its snapshot.

### Notebook

Click **All notes** or the extension icon in Chrome. Search by problem ID, title, note text or tag. Filter by topic or **Starred only**, then sort by creation date, last update or starred status. Click a result to reopen the problem with its note.

Drafts, custom cases, templates, notes, stars, snapshots, compiler choices and Run settings live in [`chrome.storage.local`](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas). **All Codeforces accounts in the same Chrome profile share this data.** The extension has no separate account, cloud sync, activity tracking, analytics or recommendations.

[↑ Back to index](#contents)

## Settings reference

Click the extension icon in Chrome, then the **Settings** gear beside **Problemset**.

### Run settings

Both switches apply to the next **Run**. **Submit** always opens in the foreground.

| Setting | Default | What it does |
|---|---|---|
| **Open test tab in background** | Off | Keep the problem tab active while Codeforces runs the test. |
| **Close test tab after output** | Off | Close the test tab once the workspace displays the result. |

Tabs stay open if they need review, contain your edits or offer **Restore previous test**.

### Back up or restore your data

Open **Settings → Local data**. **Export before uninstalling the extension or moving to another Chrome profile.**

* **Export** downloads a JSON backup of your saved work and preferences, including notes hidden by filters. Keep it private because it contains readable code and notes.
* **Import** opens a file picker. Choose a trusted backup and confirm **Import data**. The extension validates the file, replaces matching entries and keeps entries absent from the backup. Refresh open problem tabs before editing so they load the restored drafts and cases.

## Troubleshooting

| Problem | What to try |
|---|---|
| Chrome cannot find the manifest. | Run `bun run build` and select `dist/` in **Load unpacked**. Check that `manifest.json` is directly inside that folder. |
| The workspace is missing. | Open a problem page, complete any Codeforces verification and refresh. If you switched views, click **Switch To New UI**. |
| The button says **Sign in to submit**. | Sign in on Codeforces, then refresh the problem tab. |
| Run or Submit opens an unfilled form. | Check the new tab for a redirect or verification prompt. Choose the exact compiler version and use **Copy code** to complete the form. |
| The editor says **Save failed**. | Copy your code before leaving or reloading the page. |
| A note says **Edited in another tab**. | Compare both versions. **Keep my edit** asks before overwriting the other tab’s change. |

[↑ Back to index](#contents)

<a id="development-and-tests"></a>

## Development

Bun bundles the JavaScript and copies static files. Tailwind CSS compiles [content.css](src/workspace/content.css) and its imports without a global reset.

After editing the source, run `bun run build`, click **Reload** for Codeforces Redesigned at `chrome://extensions` and refresh the problem tab.

### Run the tests

Install Playwright’s Chromium once, or set `CHROMIUM_PATH` to an existing Chrome for Testing executable and skip the install command.

```sh
bunx playwright install chromium --no-shell
bun run test
```

The test command rebuilds the extension and runs five suites in temporary Chromium profiles. They cover the workspace, drafts and templates, Codeforces forms, test output, notes and backups. The tests intercept Codeforces requests, so they run without a live account or real submissions.

### Project structure

| Path | Purpose |
|---|---|
| [`manifest.json`](manifest.json) | Manifest V3 permissions, page matches and extension entry points |
| [`build.js`](build.js) | JavaScript bundles, HTML templates, fonts and static assets |
| [`src/workspace/`](src/workspace/) | Problem navigation, statement, resizable panels and test cases |
| [`src/editor/`](src/editor/) | CodeMirror, compiler matching, starter templates and drafts |
| [`src/submissions/`](src/submissions/) | Run and Submit actions, service worker, Codeforces forms and Ace integration |
| [`src/notes/`](src/notes/) | Problem notes and the shared notebook |
| [`src/popup/`](src/popup/) | Toolbar popup, Run settings and JSON backups |
| [`src/icons.js`](src/icons.js), [`src/icons.css`](src/icons.css) | Lucide helpers and shared icon styles |
| [`src/site.css`](src/site.css) | Dark theme for Codeforces pages |
| [`assets/`](assets/) | Extension icons, KaTeX fonts and font license |
| [`tests/`](tests/) | Chromium test suites and shared browser launcher |
| `dist/` | Generated extension loaded by Chrome |

<a id="assets"></a>

### Icons and fonts

Use Lucide names in [workspace.html](src/workspace/workspace.html) or [popup.html](src/popup/popup.html), for example `<svg data-lucide="play"></svg>`. In JavaScript, use the `icon("star")` macro as in [notebook.js](src/notes/notebook.js). Bun inlines only the requested SVGs. Give icon-only buttons an accessible name.

The build packages three PNG icons and one WOFF2 file per KaTeX font face. The problem ID, sample values and legacy TeX spans use these fonts. Codeforces renders its own MathJax equations.

<a id="credits-and-inspiration"></a>

## Credits

* [Leetify for Codeforces](https://leetify-dun.vercel.app/) inspired the split workspace. The PNG extension icons and KaTeX fonts came from its [Chrome Web Store extension](https://chromewebstore.google.com/detail/leetify-for-codeforces/efdidgeaehmaiobeldfiomlnhjnneghl).
* [CodeMirror](https://codemirror.net/) powers the solution editor.
* [Lucide](https://lucide.dev/icons/) provides the interface icons. The build includes the license in `dist/assets/lucide-LICENSE.txt`.
* The bundled KaTeX fonts include the [SIL Open Font License](assets/katex-fonts/OFL.txt).

## License

Codeforces Redesigned’s original source code and documentation are available under the [MIT License](LICENSE).

[↑ Back to index](#contents)
