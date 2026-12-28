const puppeteer = require('puppeteer');

let browserPromise = null;
let browserInstance = null;

/**
 * Returns a shared singleton Puppeteer Browser instance.
 * Automatically re-launches if the browser crashes or disconnects.
 */
async function getSharedBrowser() {
  if (browserInstance && browserInstance.connected) {
    return browserInstance;
  }

  if (!browserPromise) {
    browserPromise = puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    })
      .then((browser) => {
        browserInstance = browser;
        browser.on('disconnected', () => {
          browserInstance = null;
          browserPromise = null;
        });
        return browser;
      })
      .catch((err) => {
        browserInstance = null;
        browserPromise = null;
        throw err;
      });
  }

  return browserPromise;
}

/**
 * Renders HTML into a PDF Buffer using a fresh lightweight page on the shared browser.
 * Always closes the page in finally so there are no memory leaks.
 */
async function renderHtmlToPdfBuffer(htmlContent, pdfOptions = {}) {
  const browser = await getSharedBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' });
    const uint8Pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      ...pdfOptions
    });
    return Buffer.from(uint8Pdf);
  } finally {
    try {
      await page.close();
    } catch (_) {
      // Ignore close error if browser disconnected
    }
  }
}

// Graceful cleanup on process exit
async function closeSharedBrowser() {
  if (browserInstance) {
    try {
      await browserInstance.close();
    } catch (_) {}
    browserInstance = null;
    browserPromise = null;
  }
}

process.on('SIGINT', async () => {
  await closeSharedBrowser();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await closeSharedBrowser();
  process.exit(0);
});

module.exports = {
  getSharedBrowser,
  renderHtmlToPdfBuffer,
  closeSharedBrowser
};
