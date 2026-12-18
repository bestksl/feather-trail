'use strict';
const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const { mkdirSync } = require('node:fs');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const smoke = !app.isPackaged && process.argv.includes('--smoke-test');
const game = app.isPackaged
  ? path.join(process.resourcesPath, 'game')
  : path.resolve(__dirname, '../../dist/game');
const home = 'feather://game/index.html';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
  '.gs': 'application/octet-stream'
};

// A stable origin keeps the field guide and photos across upgrades, with no
// local server, public listener or file:// access from the game.
protocol.registerSchemesAsPrivileged([{
  scheme: 'feather',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);
async function serve(request) {
  const url = new URL(request.url);
  const type = types[path.extname(url.pathname)];
  if (request.method !== 'GET' || url.host !== 'game' || !type ||
      !/^\/(assets\/)?[a-z0-9_-]+\.[a-z0-9]+$/i.test(url.pathname)) {
    return new Response(null, { status: 404 });
  }
  try {
    const bytes = await readFile(path.join(game, url.pathname.slice(1)));
    return new Response(bytes, { headers: {
      'Content-Type': type,
      'Content-Length': String(bytes.length),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
    }});
  } catch {
    return new Response(null, { status: 404 });
  }
}

function configureSession(ses) {
  ses.protocol.handle('feather', serve);
  const allowed = (page, type) => page?.getURL().split('?')[0] === home &&
    (type === 'fullscreen' || type === 'pointerLock');
  ses.setPermissionCheckHandler(allowed);
  ses.setPermissionRequestHandler((page, type, done) => done(allowed(page, type)));
  ses.on('will-download', (event, item) => {
    const name = path.basename(item.getFilename());
    const url = item.getURL();
    const photo = url.startsWith('data:image/jpeg;base64,') && name.endsWith('.jpg');
    const backup = url.startsWith('blob:feather://game/') && name.endsWith('.json');
    if (!photo && !backup) return event.preventDefault();
    // Keep the native save dialog, including overwrite confirmation. Import
    // uses the game's standard file input; no filesystem bridge is exposed.
    item.setSaveDialogOptions({
      defaultPath: path.join(app.getPath('downloads'), name),
      filters: [{ name: photo ? 'JPEG' : 'JSON', extensions: [photo ? 'jpg' : 'json'] }]
    });
  });
}

function openGame() {
  const window = new BrowserWindow({
    width: 1366, height: 800, minWidth: 760, minHeight: 450,
    backgroundColor: '#111d18', show: !smoke, autoHideMenuBar: true,
    webPreferences: {
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, backgroundThrottling: !smoke
    }
  });
  const page = window.webContents;
  page.on('will-navigate', event => event.preventDefault());
  page.setWindowOpenHandler(({ url }) => {
    // Only the field guide's attribution links may open outside the app.
    const link = URL.parse(url);
    if (link && ['https://creativecommons.org', 'https://www.inaturalist.org',
      'https://xeno-canto.org'].includes(link.origin) && !link.username && !link.password) {
      shell.openExternal(link.href).catch(console.error);
    }
    return { action: 'deny' };
  });
  return window;
}

// Electron derives its profile location from productName. Keep the original
// directory so a renamed build opens the player's existing IndexedDB album.
if (smoke) {
  require('./smoke.cjs').prepare(app);
} else {
  const profile = path.join(app.getPath('appData'), 'Feather Trail');
  mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
}
app.setPath('sessionData', app.getPath('userData'));
if (process.platform === 'win32') app.setAppUserModelId('lab.lightwitness.feathertrail');
app.whenReady().then(async () => {
  configureSession(session.defaultSession);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ role: 'fileMenu' }]),
    { role: 'editMenu' },
    { label: '显示', submenu: [{ role: 'togglefullscreen' }] },
    { label: '帮助', submenu: [{
      label: '代码与素材许可', click: () => shell.openPath(path.join(game, 'credits'))
    }] }
  ]));
  const window = openGame();
  if (smoke) return require('./smoke.cjs').run(app, window, home);
  await window.loadURL(home);
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) openGame().loadURL(home);
  });
}).catch(error => {
  console.error(error);
  app.exit(1);
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
