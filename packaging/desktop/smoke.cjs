'use strict';
// Development-only CI test. Never touch an existing player's album.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');

exports.prepare = app => {
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'feather-smoke-')));
  // Hosted runners may lack a physical GPU. This switch is never set in a release.
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  setTimeout(() => {
    console.error('Timed out waiting for the desktop scene');
    app.exit(1);
  }, 90_000).unref();
};

exports.run = async (app, window, home) => {
  const page = window.webContents;
  page.on('console-message', details => {
    if (details.level === 'error') console.error(details.message);
  });
  await window.loadURL(home);
  // Some hosted Intel Macs expose neither a Metal device nor working Vulkan.
  // Only those VMs may run the native menu/IO test without entering a 3D scene.
  const canRender = await page.executeJavaScript(`(async () => {
    while (document.querySelector('#homeGuide').disabled) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  })()`);
  if (!canRender) {
    assert.ok(process.env.GITHUB_ACTIONS && process.platform === 'darwin' && process.arch === 'x64',
      'WebGL unavailable on this host');
    console.warn('::warning::Intel runner lacks WebGL. Testing the menu, storage, assets and exports only.');
  } else {
    await window.loadURL(home + '?map=woods');
  }
  const results = await page.executeJavaScript(`(async () => {
    while (${canRender} && !window.XY_ENTERED) {
      if (!document.querySelector('#loadError')?.hidden) throw Error(document.querySelector('#loading').textContent);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const audio = await fetch('assets/call0.m4a?v=1');
    const decoded = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await audio.arrayBuffer());
    const points = await fetch('assets/grove.gs?v=1');
    return {
      started: ${canRender} ? !!window.XY_ENTERED : !document.querySelector('#atlas').hidden,
      isolated: !window.require && !window.process && window.isSecureContext,
      saved: (await BirdAlbum.mode()) === 'indexedDB',
      offline: document.querySelector('#setupLive').hidden,
      audio: decoded.duration > 0,
      splats: (await points.arrayBuffer()).byteLength === XY_FILES.sizes['grove.gs'],
      confined: (await fetch('/credits/LICENSE')).status === 404
    };
  })()`);
  console.log('Desktop checks', results);
  for (const [key, passed] of Object.entries(results)) assert.equal(passed, true, key);
  // Exercise the actual game export functions but keep the dialog and files
  // out of the player's Downloads folder.
  async function exportFile(ext, action) {
    const file = path.join(app.getPath('userData'), 'test.' + ext);
    const saved = new Promise((resolve, reject) => {
      page.session.once('will-download', (event, item) => {
        if (event.defaultPrevented || !item.getFilename().endsWith('.' + ext)) {
          event.preventDefault();
          reject(Error('Rejected ' + ext + ' download'));
          return;
        }
        item.setSavePath(file);
        item.once('done', (_event, state) => resolve(state));
      });
    });
    await page.executeJavaScript(action, true);
    assert.equal(await saved, 'completed');
    return fs.readFileSync(file);
  }
  assert.equal(JSON.parse(await exportFile('json', 'Backup.exportFile(true)')).format, 'xunyu.backup');
  const photo = await exportFile('jpg', `download({bird:0, time:1,
    src:document.createElement('canvas').toDataURL('image/jpeg')})`);
  assert.equal(photo.readUInt16BE(0), 0xffd8);
  console.log('Passed JSON and JPEG downloads');
  app.exit(0);
};
