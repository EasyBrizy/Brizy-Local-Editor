// BRZ-2712: N mobile loads of PATH; count hydration errors, check #mm-0 and that the mobile menu opens.
// N=20 THROTTLE=6 PATHNAME=/ BASE=http://localhost:3028 NOHYDRATE=1 (block Next chunks: SSR-only baseline)
import { open } from "../../lib.mjs";
import { BASE, stub } from "./env.mjs";

const N = Number(process.env.N ?? 20);
const THROTTLE = Number(process.env.THROTTLE ?? 1);
const PATHNAME = process.env.PATHNAME ?? "/";
const VERBOSE = !!process.env.VERBOSE;
const HYD = /hydrat|Minified React error #(418|423|425)/i;

const { browser, close } = await open(import.meta.url);
const rows = [];
try {
  for (let i = 1; i <= N; i++) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    // Every non-GET is blocked: the demo DB is a shared Mongo. Page routes (stub) win over this one.
    await ctx.route("**/*", (r) =>
      ["GET", "OPTIONS"].includes(r.request().method())
        ? r.fallback()
        : (VERBOSE && console.log(`[blocked] ${r.request().method()} ${r.request().url()}`), r.abort()),
    );
    await ctx.addInitScript(() => {
      window.__t = {};
      document.addEventListener("DOMContentLoaded", () => (window.__t.dcl = Math.round(performance.now())));
      new MutationObserver(() => {
        if (!window.__t.mm0 && document.getElementById("mm-0")) window.__t.mm0 = Math.round(performance.now());
      }).observe(document, { childList: true, subtree: true });
      // Count Brizy init emits on every window.Brz the bundles create, and DOMContentLoaded events.
      window.__emits = {};
      window.__dclEvents = 0;
      document.addEventListener("DOMContentLoaded", () => window.__dclEvents++);
      let brz;
      Object.defineProperty(window, "Brz", {
        configurable: true,
        get: () => brz,
        set(v) {
          brz = v;
          if (v && typeof v.emit === "function") {
            const emit = v.emit;
            v.emit = function (e, ...rest) {
              if (/^init/.test(e)) window.__emits[e] = (window.__emits[e] ?? 0) + 1;
              return emit.call(this, e, ...rest);
            };
          }
        },
      });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => HYD.test(e.message) && errors.push(e.message.split("\n")[0]));
    page.on("console", (m) => {
      if (m.type() === "error" && HYD.test(m.text())) errors.push(m.text().split("\n")[0]);
      if (VERBOSE) console.log(`[console.${m.type()}] ${m.text().slice(0, 300)}`);
    });
    await stub(page, () => {});
    // Page content loads widgets from localhost:3000 (the user's dev server): answer locally, never touch it.
    await page.route(/^http:\/\/localhost:3000\//, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    // Attribution controls: BLOCK_RE answers matching scripts with empty JS; DELAY_RE holds them DELAY_MS.
    if (process.env.BLOCK_RE)
      await page.route(new RegExp(process.env.BLOCK_RE), (r) =>
        r.fulfill({ contentType: "text/javascript", body: "" }),
      );
    if (process.env.DELAY_RE)
      await page.route(new RegExp(process.env.DELAY_RE), (r) =>
        new Promise((ok) => setTimeout(ok, Number(process.env.DELAY_MS ?? 15000))).then(() => r.fallback()),
      );
    if (process.env.NOHYDRATE) await page.route(`${BASE}/_next/static/chunks/**`, (r) => r.abort());
    if (THROTTLE > 1) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: THROTTLE });

    const res = await page.goto(`${BASE}${PATHNAME}`, { waitUntil: "load", timeout: 180000 });
    await page.waitForTimeout(3000 + 1000 * THROTTLE);
    const state = await page.evaluate(() => ({
      ...window.__t,
      mm0Final: !!document.getElementById("mm-0"),
      emits: window.__emits,
      dclEvents: window.__dclEvents,
      dupScripts: (() => {
        const srcs = [...document.scripts].map((x) => x.src).filter(Boolean);
        return srcs.length - new Set(srcs).size;
      })(),
    }));
    const icon = page
      .locator(".brz-mm-menu__icon:not(.brz-popup2 .brz-mm-menu__icon)")
      .filter({ visible: true })
      .first();
    let iconVisible = (await icon.count()) > 0,
      opened = false;
    // A Brizy page-load popup covers the icon: close it like a visitor would.
    // Several are stacked; only the top one's close button takes the tap.
    for (let k = 0; k < 10 && (await page.locator(".brz-popup2--opened").count()); k++) {
      for (const c of await page.locator(".brz-popup2--opened .brz-popup2__close").filter({ visible: true }).all())
        await c.tap({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    if (iconVisible) {
      await icon.tap({ timeout: 10000 }).catch((e) => console.log(`[tap failed] ${e.message.split("\n")[0]}`));
      await page.waitForTimeout(1500);
      opened = await page.evaluate(() => !!document.querySelector(".brz-mm-wrapper_opened, .brz-mm-menu_opened"));
    }
    const row = {
      i,
      status: res.status(),
      hydErr: errors.length,
      dcl: state.dcl,
      mm0At: state.mm0 ?? null,
      mm0Final: state.mm0Final,
      iconVisible,
      opened,
      emits: state.emits,
      dclEvents: state.dclEvents,
      dupScripts: state.dupScripts,
    };
    rows.push(row);
    console.log(JSON.stringify(row) + (errors.length ? "  " + errors[0].slice(0, 100) : ""));
    if (i === 1)
      await page.screenshot({ path: new URL(`./out/brz-2712-hydration-t${THROTTLE}.png`, import.meta.url).pathname });
    await ctx.close();
  }
} finally {
  await close();
}
const sum = (k) => rows.filter((r) => r[k]).length;
console.log(
  `SUMMARY base=${BASE}${PATHNAME} throttle=${THROTTLE}x nohydrate=${!!process.env.NOHYDRATE} block=${
    process.env.BLOCK_RE ?? "-"
  } delay=${process.env.DELAY_RE ?? "-"} loads=${rows.length} hydErrLoads=${sum("hydErr")} mm0Final=${sum(
    "mm0Final",
  )} iconVisible=${sum("iconVisible")} menuOpened=${sum("opened")}`,
);
