# BRZ-2712 handoff — preview scripts vs hydration (mobile menu)

Temporary: delete this folder before the PR is merged.

Jira: BRZ-2712. Caused by BRZ-2669 (Next 14 → 16). Branch `BRZ-2712-preview-scripts-hydration`, from `33e33e89`.
The fix is in `packages/demo-nextjs/src` (5 files, see below). Checked: `tsc --noEmit` 0, `eslint` 0,
`prettier --check` OK. **Not run after the fix: `next build`, any browser test.**

## Root cause (measured / read in source)

1. Brizy preview scripts are `defer` (not sync). `preview.min.js` emits `init.dom` on DOMContentLoaded+rAF
   (editor repo `visual/editor/js/bootstraps/preview/index.ts:49-65`; pro: `pro/index.preview.ts:24-39`).
   Start check: `readyState === "complete" ? init() : addEventListener("DOMContentLoaded", init)`.
2. Menu export: with exactly one `.brz-root__container` mmenu does not wrap body; otherwise the defaults wrap all
   body children into `div#mm-0` (editor `editorComponents/Menu/export.ts:49,805-831`). Our `/` has 7 containers
   (header + page + footer + popups concatenated).
3. Next 16 hydrates `document` concurrently inside `startTransition`
   (`node_modules/next/dist/client/app-index.js:33,369-373`), so DCL lands mid-hydration → mismatch at
   `<__next_metadata_boundary__><div hidden>` vs `#mm-0` → React client-renders the whole root;
   `clearContainerSparingly` (`next/dist/compiled/react-dom/cjs/react-dom-client.development.js:24885`) removes
   `#mm-0` and keeps the old SCRIPTs; client-created scripts never run → menu dead.
4. App Router runs on Next's vendored React `19.3.0-canary-89d7b2b4-20261123`, not the app's react 18.3.1
   (confirmed at runtime via the devtools hook). The ticket's "re-measure after React 19" changes nothing.

## Measurements before the fix

Mobile 390×844, fresh browser context per load, every non-GET blocked (shared Mongo).

| Run                                       | Hydration failed                              | `#mm-0` kept / menu opens          |
| ----------------------------------------- | --------------------------------------------- | ---------------------------------- |
| dev, 20 loads                             | 14/20                                         | 6/20                               |
| prod (`next build` + `next start`) 6× CPU | 8/20 (`#418`)                                 | 12/20                              |
| dev, Brizy CDN scripts held 15 s          | 0/6                                           | 6/6 → no other mismatch source     |
| dev, pro group blocked                    | no "Hydration failed" (dev attr warning only) | no `#mm-0` (mmenu is in pro group) |
| SSR only (Next chunks blocked)            | 0/2                                           | 2/2 (validates the menu check)     |

Every failed load = no `#mm-0` = menu does not open. Control on master: **blocked** (see "Left").

## The fix (`packages/demo-nextjs/src`)

- `utils/makeAssets.tsx`: `makeScript` returns `ScriptData[]` = `{ attrs, src?, code? }` instead of JSX.
- `utils/index.ts`: `getAssetList` (shared) + `getAssets(styles, extra?)` + `getScripts(scripts)`;
  `assemblePages` returns `scripts: ScriptData[]`.
- `components/Preview/Scripts.tsx`: `"use client"` loader. In `useEffect` (after hydration): plain scripts first,
  `defer` last (parser order); src with `async = false`; inline waits for earlier src; then one
  `document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }))`. `useRef` guard for StrictMode.
- `components/Preview/Page.tsx`: prop type only. `components/Preview/NotFound.tsx`: new `getAssets` call.

## Playwright setup on another machine

The scenario is in `playwright/` here. Don't install Playwright into this repo:

```sh
mkdir -p ~/tools/playwright/runs/brizy-local && cd ~/tools/playwright
npm init -y && npm i --save-exact playwright@1.65.2 && npx playwright install chromium
cp <repo>/handoff/BRZ-2712/playwright/lib.mjs ~/tools/playwright/
cp <repo>/handoff/BRZ-2712/playwright/{env,brz-2712-hydration}.mjs ~/tools/playwright/runs/brizy-local/
```

Demo: build workspace deps once (`npx turbo run build --filter='demo-nextjs^...'`), `.env` in
`packages/demo-nextjs`. Scenario env: `BASE N THROTTLE PATHNAME NOHYDRATE BLOCK_RE DELAY_RE DELAY_MS VERBOSE`.
It answers `localhost:3000/**` with empty JS (page content loads widgets from there), blocks every non-GET, and
closes the stacked page-load popups before tapping `.brz-mm-menu__icon`. The counters `emits` / `dclEvents` /
`dupScripts` were added but **never run yet**.

## Tests to do (Done when: 0 hydration errors /20 in dev and in prod 6×, menu opens)

1. Dev: `npx next dev -p 3028` in `packages/demo-nextjs`, then
   `BASE=http://localhost:3028 N=20 node runs/brizy-local/brz-2712-hydration.mjs`.
   Expect `hydErrLoads=0 mm0Final=20 menuOpened=20`, `dupScripts` 0, and `emits` the same as the SSR-only
   baseline (`NOHYDRATE=1 N=3`), i.e. `init.dom` once.
2. Prod: `npx next build && npx next start -p 3029`, then `BASE=http://localhost:3029 N=20 THROTTLE=6 ...`.
3. Risk: `load` before the loader runs (bundles take the "complete" branch and may init once per bundled
   version → double `init.dom`). Make `load` fire early, e.g. add an option that aborts images and iframes
   (`page.route(/\.(png|jpe?g|webp|gif|svg)$|google\.com\/maps/, ...)`) with THROTTLE=6; check `emits` and the menu.
   Delaying `/_next/static/chunks` does NOT do it: async scripts block `load`.
4. Second DCL: listeners from inline code inside `html` (project Code Injection) get DOMContentLoaded twice.
   Test without writing to the shared DB (e.g. rewrite the HTML in `page.route`).
5. SSR: `curl -s localhost:3029/ | grep -c 'class="brz-script'` in the HTML part → 0; page content still there.
6. Story page: `PATHNAME=/story/<slug>` (find a slug first), 20 loads.
7. Popups: page-load popups opened in every run before the fix; confirm they still open.

## Left besides tests

- `demo/nextjs-contenful`: same code (`makeAssets.tsx` identical). Recommended as a follow-up PR, a copy of this
  fix; only tsc/build can check it (no `.env` there).
- Master control (is it a regression from Next 16?): blocked. A master worktree after `npm ci` could not resolve
  `mongoose` and `/` answered 500 on Next 14.2.5. Still "unverified vs master".
- Ticket text to correct: scripts are `defer`; prod is 8/20 (not 6/6); the React 19 note is moot (root cause 4).
- Brizy-side ticket candidate: mmenu wraps `<body>` when the `.brz-root__container` count ≠ 1
  (`Menu/export.ts:805-831`); it breaks any host that hydrates body.
- Out of scope: `/` HTML is 3.4 MB, 1.9 MB of it is the RSC payload repeating html/styles.
- Shortcut in the loader: a `src` script with a non-JS `type` never fires `load`, so the queue stalls and DCL is
  never dispatched. Brizy assets are JS only.

## Draft commit message

```
fix(demo): insert preview scripts after hydration

Brizy preview scripts ran at DOMContentLoaded while React was still
hydrating the document. mmenu wrapped the children of <body> in
div#mm-0, hydration failed, React re-rendered the page and dropped
the wrapper, so the mobile menu stopped working.

Pass the scripts as data and insert them from a client effect in the
parser's order, then dispatch DOMContentLoaded once so the Brizy
bootstraps init.
```
