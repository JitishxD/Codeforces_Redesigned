import { basename } from "node:path";
import { template } from "./src/icons.js";

await Bun.build({
  entrypoints: [
    "src/workspace/content.js",
    "src/submissions/form.js",
    "src/submissions/ace.js",
    "src/submissions/worker.js",
    "src/popup/popup.js",
  ],
  naming: "[name].[ext]",
  outdir: "dist",
  format: "iife",
  target: "browser",
  minify: true,
});

const { outputs: [editor] } = await Bun.build({
  entrypoints: ["src/editor/editor.js"],
  target: "browser",
  minify: true,
});
// Chrome rejects the literal U+FFFF that Bun emits for CodeMirror's line break.
await Bun.write("dist/editor.js", (await editor.text()).replaceAll("\uffff", "\\uffff"));
await Bun.write("dist/manifest.json", Bun.file("manifest.json"));
await Bun.write("dist/LICENSE", Bun.file("LICENSE"));
await Bun.write("dist/popup.html", template("src/popup/popup.html"));
await Bun.write("dist/assets/lucide-LICENSE.txt", Bun.file(Bun.resolveSync("lucide-static/LICENSE", import.meta.dir)));
for (const file of ["site.css", "icons.css", "popup/popup.css", "notes/notes.css"]) {
  await Bun.write(`dist/${basename(file)}`, Bun.file(`src/${file}`));
}

// Register all faces but let Chrome fetch only the ones used on each page.
const faces = [];
for (const path of new Bun.Glob("assets/**/*.{png,woff2,txt}").scanSync()) {
  await Bun.write(`dist/${path}`, Bun.file(path));
  if (!path.endsWith(".woff2")) continue;
  const url = path.replaceAll("\\", "/");
  const [family, variant] = url.split("/").pop().split("-");
  const weight = variant.includes("Bold") ? 700 : 400;
  const style = variant.includes("Italic") ? "italic" : "normal";
  faces.push(`@font-face{font-family:${family};font-weight:${weight};font-style:${style};font-display:swap;src:url("chrome-extension://__MSG_@@extension_id__/${url}") format("woff2")}`);
}
await Bun.write("dist/fonts.css", faces.sort().join("\n"));
