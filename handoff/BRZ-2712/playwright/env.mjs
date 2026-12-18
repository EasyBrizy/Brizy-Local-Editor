// Shared setup for demo-nextjs scenarios: block writes to the shared Mongo, stub admin.brizy.io.
export const BASE = process.env.BASE ?? "http://localhost:3027";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export const MEDIA = [
  {
    id: 1,
    uid: "stub-uid-1",
    name: "stub-uid-1",
    filename: "kitten.png",
    alt_title: "kitten",
    mime: "image/png",
    metadata: JSON.stringify({ width: 640, height: 480 }),
    size: 68,
    type: "image",
    author: "stub",
    url: "https://cloud-1de12d.b-cdn.net/media/original/stub-uid-1/kitten.png",
  },
];

export async function stub(page, log = console.log) {
  // Writes: never let the editor save into the shared demo DB.
  await page.route(`${BASE}/api/**`, (r) =>
    r.request().method() === "GET"
      ? r.fallback()
      : (log(`[blocked] ${r.request().method()} ${r.request().url()}`), r.fulfill({ status: 200, json: {} })),
  );
  // Cross-origin with a custom header: answer the CORS preflight too, or the browser drops the response.
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "*",
  };
  // REAL=1: the real admin.brizy.io and CDN; only the missing CORS headers are added. Writes stay blocked.
  if (process.env.REAL) {
    await page.route("https://admin.brizy.io/**", async (r) => {
      const u = new URL(r.request().url());
      const m = r.request().method();
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      if (m !== "GET") return log(`[blocked] ${m} ${u.pathname}`), r.fulfill({ status: 403, headers: cors, json: {} });
      // admin.brizy.io answers 502 to a "HeadlessChrome" user agent; a desktop Chrome one passes.
      const ua = r.request().headers()["user-agent"].replace("HeadlessChrome", "Chrome");
      const res = await r.fetch({ headers: { ...r.request().headers(), "user-agent": ua } });
      log(`[real] ${m} ${u.pathname.replace(/projects\/\d+/, "projects/<id>")} -> ${res.status()}`);
      return r.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
    });
    return;
  }
  await page.route("https://admin.brizy.io/**", (r) => {
    const u = new URL(r.request().url());
    const m = r.request().method();
    log(`[stub] ${m} ${u.pathname}`);
    if (m === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    if (u.pathname.includes("media-upload-third-party-elements-access"))
      return r.fulfill({ headers: cors, json: { projectId: 1, token: "stub" } });
    if (m !== "GET") return r.fulfill({ headers: cors, json: {} });
    if (u.pathname.endsWith("/media"))
      return new Promise((ok) => setTimeout(ok, Number(process.env.MEDIA_DELAY ?? 800))).then(() =>
        r.fulfill({ headers: cors, json: MEDIA }),
      );
    return r.fulfill({ status: 404, headers: cors, json: {} });
  });
  await page.route("https://cloud-1de12d.b-cdn.net/media/**", (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
}
