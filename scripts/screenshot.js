/**
 * ReadmitIQ — automated screenshot script
 * Usage: EMAIL=you@email.com PASSWORD=yourpass node scripts/screenshot.js
 */

const { chromium } = require("playwright");
const path = require("path");

const EMAIL    = process.env.EMAIL;
const PASSWORD = process.env.PASSWORD;
const BASE_URL = "https://frontend-kappa-six-17.vercel.app";
const OUT_DIR  = path.join(__dirname, "../docs/screenshots");

if (!EMAIL || !PASSWORD) {
  console.error("Usage: EMAIL=you@email.com PASSWORD=yourpass node scripts/screenshot.js");
  process.exit(1);
}

const PAGES = [
  { name: "dashboard",      path: "/",          waitFor: ".recharts-wrapper",         label: "Dashboard" },
  { name: "patients",       path: "/patients",  waitFor: "table",                     label: "Patients List" },
  { name: "patient-detail", path: null,         waitFor: null,                        label: "Patient Detail" },
  { name: "watch",          path: "/watch",     waitFor: "table",                     label: "Patients to Watch" },
  { name: "analytics",      path: "/analytics", waitFor: ".recharts-wrapper",         label: "Analytics" },
  { name: "predict",        path: "/predict",   waitFor: "form",                      label: "Predict" },
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  // ── Login ────────────────────────────────────────────────────────────────
  console.log("Logging in…");
  await page.goto(`${BASE_URL}/login`);
  await page.waitForSelector("input[type=email]");
  await page.fill("input[type=email]", EMAIL);
  await page.fill("input[type=password]", PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL(`${BASE_URL}/`, { timeout: 30000 });
  await page.waitForTimeout(3000); // let dashboard data load
  console.log("Logged in ✓");

  // ── Dashboard ─────────────────────────────────────────────────────────────
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT_DIR}/dashboard.png`, fullPage: false });
  console.log("  ✓ dashboard.png");

  // ── Patients List ─────────────────────────────────────────────────────────
  await page.goto(`${BASE_URL}/patients`);
  await page.waitForSelector("table", { timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT_DIR}/patients.png`, fullPage: false });
  console.log("  ✓ patients.png");

  // ── Patient Detail (first patient from the list) ──────────────────────────
  const firstLink = await page.$("tbody tr:first-child td:first-child a");
  if (firstLink) {
    await firstLink.click();
    await page.waitForTimeout(5000); // wait for SHAP + AI to load
    await page.screenshot({ path: `${OUT_DIR}/patient-detail.png`, fullPage: false });
    console.log("  ✓ patient-detail.png");
  }

  // ── Patients to Watch ─────────────────────────────────────────────────────
  await page.goto(`${BASE_URL}/watch`);
  await page.waitForSelector("table", { timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT_DIR}/watch.png`, fullPage: false });
  console.log("  ✓ watch.png");

  // ── Analytics ─────────────────────────────────────────────────────────────
  await page.goto(`${BASE_URL}/analytics`);
  await page.waitForSelector(".recharts-wrapper", { timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT_DIR}/analytics.png`, fullPage: false });
  console.log("  ✓ analytics.png");

  // ── Predict (with sample loaded) ──────────────────────────────────────────
  await page.goto(`${BASE_URL}/predict`);
  await page.waitForSelector("form", { timeout: 10000 });
  // Click "Load Sample" button
  const loadSample = await page.$("button:has-text('Load Sample')");
  if (loadSample) {
    await loadSample.click();
    await page.waitForTimeout(500);
    // Submit the prediction
    await page.click("button[type=submit]");
    await page.waitForTimeout(4000);
  }
  await page.screenshot({ path: `${OUT_DIR}/predict.png`, fullPage: false });
  console.log("  ✓ predict.png");

  await browser.close();
  console.log(`\nAll screenshots saved to docs/screenshots/`);
})();
