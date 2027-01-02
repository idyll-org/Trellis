// Opens the Notes example's Swagger UI in Chromium, on the display that
// `xvfb-run` gives it, tries two of its operations from the page, and saves
// screenshots of what it saw in `shots/`. It fails if the page does not
// show the operations, if trying one does not answer as the document says,
// or if the browser refused anything the page loads (a Content-Security-
// Policy that is too strict, say).
//
//   xvfb-run -a node check.mjs [http://127.0.0.1:8080]

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:8080";
const shots = new URL("./shots/", import.meta.url).pathname;
mkdirSync(shots, { recursive: true });

const problems = [];
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("console", (m) => {
  // A failed load is reported below, with its address.
  if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) {
    problems.push(`console: ${m.text()}`);
  }
});
page.on("response", (r) => {
  // What Swagger UI tries on purpose (`404` from `GET /api/notes/...`) is
  // checked where it is tried; anything else the page loads has to load.
  if (r.status() >= 400 && !r.url().includes("/api/")) problems.push(`${r.status()} for ${r.url()}`);
});
page.on("pageerror", (e) => problems.push(`page: ${e.message}`));

async function shot(name, target = page) {
  await target.screenshot({ path: `${shots}${name}.png` });
}

// Try the operation `id` from the page, with `body` if it takes one, and
// answer the status it got.
async function tryIt(id, body) {
  const op = page.locator(`#${id}`);
  await op.locator(".opblock-summary").first().click();
  if (body !== undefined) {
    const text = op.locator("textarea.body-param__text");
    await text.fill(body);
  }
  await op.locator("button.execute").click();
  const status = op.locator(".live-responses-table .response .response-col_status").first();
  await status.waitFor({ timeout: 15000 });
  return { op, status: (await status.innerText()).trim() };
}

try {
  await page.goto(`${base}/swagger/`);
  await page.locator(".opblock").first().waitFor({ timeout: 30000 });
  await shot("1-overview");

  const post = await tryIt("operations-notes-postApiNotes", '{"text": "Buy milk"}');
  if (post.status !== "201") problems.push(`POST /api/notes answered ${post.status}, not 201`);
  await post.op.scrollIntoViewIfNeeded();
  await shot("2-try-post", post.op);

  const list = await tryIt("operations-notes-getApiNotes");
  if (list.status !== "200") problems.push(`GET /api/notes answered ${list.status}, not 200`);
  await shot("3-try-get", list.op);

  // The schemas, at the foot of the page: a picture, not a check.
  const models = page.locator("section.models");
  if ((await models.count()) > 0) {
    await models.scrollIntoViewIfNeeded();
    await models.locator(".model-container .model-box-control").first().click().catch(() => {});
    await shot("4-schemas", models);
  }
} catch (e) {
  problems.push(String(e));
  await shot("failed").catch(() => {});
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Swagger UI works; screenshots in ${shots}`);
