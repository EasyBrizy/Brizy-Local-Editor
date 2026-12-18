// Shared helpers for throwaway browser checks in runs/*.mjs.
// How and when to use them: ~/.claude/skills/browser-check/SKILL.md
import { mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";

const PROBE_TYPES = ["pointerdown", "mousedown", "mousemove", "mouseup", "selectstart", "dragstart"];

// Fresh browser + isolated context (no cookies, no cache) for one run.
// HEADED=1 shows the window, SLOWMO=<ms> slows every action down,
// BROWSER=chromium|firefox|webkit picks the engine (default chromium),
// STATE=<file> starts from a saved login (context.storageState) instead of an empty context.
export async function open(scriptUrl) {
  const file = fileURLToPath(scriptUrl);
  const name = basename(file).replace(/\.m?js$/, "");
  const outDir = join(dirname(file), "out");
  mkdirSync(outDir, { recursive: true });

  const engine = { chromium, firefox, webkit }[process.env.BROWSER ?? "chromium"];
  if (!engine) throw new Error(`unknown BROWSER ${process.env.BROWSER}`);
  const browser = await engine.launch({
    headless: !process.env.HEADED,
    slowMo: Number(process.env.SLOWMO ?? 0),
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: process.env.STATE || undefined,
  });

  // Runs in every frame, iframes included, before the page's own scripts.
  await context.addInitScript((types) => {
    const log = [];
    Object.defineProperty(window, "__probe", { value: log });
    for (const type of types) {
      addEventListener(
        type,
        (e) =>
          log.push({
            type,
            trusted: e.isTrusted,
            x: e.clientX,
            y: e.clientY,
            buttons: e.buttons,
          }),
        true,
      );
    }
  }, PROBE_TYPES);

  const page = await context.newPage();
  page.on("console", (m) => console.log(`[console.${m.type()}] ${m.text()}`));
  page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
  page.on("dialog", (d) => {
    console.log(`[dialog] ${d.type()}: ${d.message()}`);
    d.dismiss();
  });

  let shots = 0;
  return {
    browser,
    context,
    page,
    async shot(label) {
      shots += 1;
      const path = join(outDir, `${name}-${String(shots).padStart(2, "0")}-${label}.png`);
      await page.screenshot({ path });
      console.log(`[shot] ${path}`);
      return path;
    },
    close: () => browser.close(),
  };
}

// Centre of an element in top-page CSS px; boundingBox() already adds iframe offsets.
export async function centre(locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`not visible: ${locator}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Real input (CDP Input.dispatchMouseEvent): press, `steps` moves with the button held, release.
export async function drag(page, from, to, steps) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

// Per frame: current selection text and probe event counts ("type(untrusted)" when !isTrusted).
export async function report(page) {
  const rows = [];
  for (const frame of page.frames()) {
    const data = await frame
      .evaluate(() => {
        const counts = {};
        for (const e of window.__probe ?? []) {
          const key = e.trusted ? e.type : `${e.type}(untrusted)`;
          counts[key] = (counts[key] ?? 0) + 1;
        }
        return { selection: String(getSelection()), counts };
      })
      .catch((e) => ({ error: e.message }));
    const label = frame === page.mainFrame() ? "top" : frame.name() || frame.url();
    rows.push({ frame: label, ...data });
  }
  console.log(JSON.stringify(rows, null, 2));
  return rows;
}
