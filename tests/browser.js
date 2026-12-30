import { resolve } from "node:path";
import { chromium } from "playwright";

const dist = resolve("dist");

export function launchExtension() {
  return chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    executablePath: process.env.CHROMIUM_PATH,
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
}
