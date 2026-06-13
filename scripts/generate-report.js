const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const htmlPath = path.join(__dirname, "report.html");
  await page.goto(`file://${htmlPath}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000); // let fonts load

  await page.pdf({
    path: path.join(__dirname, "../docs/ReadmitIQ-Project-Report.pdf"),
    format: "A4",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });

  await browser.close();
  console.log("PDF saved to docs/ReadmitIQ-Project-Report.pdf");
})();
