// Use Playwright's installed Chromium (npx playwright install chromium).
// Optional: set PLAYWRIGHT_BROWSERS_PATH or CHROME_CHANNEL=chrome.
// node tests/isolated.cjs tests/phone.cjs --portrait
'use strict';
const path = require('node:path');
const {chromium} = require('playwright');
const launch = chromium.launch.bind(chromium);
const sessions = new Set();
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  await Promise.allSettled([...sessions].map(session => session.close()));
  process.exit(code);
}
process.once('SIGINT', () => stop(130));
process.once('SIGTERM', () => stop(143));
// Only patch this process. Preserve launch flags, fresh profiles and the real
// Browser object so each test's finally block still awaits browser.close().
chromium.launch = async (options = {}) => {
  const args = [...(options.args || [])];
  // Keep 3D simulation in real time on macOS, especially with multiple clients.
  if (process.platform === 'darwin') args.push('--enable-gpu', '--use-gl=angle', '--use-angle=metal');
  const browser = await launch({...options, args, headless: true,
    handleSIGINT: false, handleSIGTERM: false});
  sessions.add(browser);
  browser.once('disconnected', () => sessions.delete(browser));
  return browser;
};

if (require.main === module) {
  const target = process.argv[2];
  if (!target) throw Error('Usage: node tests/isolated.cjs tests/phone.cjs --portrait');
  const test = path.resolve(target);
  if (test === __filename) throw Error('Choose a test file');
  process.argv.splice(1, 2, test);
  require(test);
}
