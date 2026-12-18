'use strict';
// Development-only CI test. Never touch an existing player's album.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');

// This function runs in the real game renderer. The smoke window is hidden,
// so send DOM events to the game rather than relying on OS keyboard focus.
async function checkControls(narrow) {
  const waitFor = async (test, message) => {
    const deadline = performance.now() + 12000;
    while (!test()) {
      if (performance.now() > deadline) throw Error(message);
      await new Promise(requestAnimationFrame);
    }
  };
  await waitFor(() => (innerWidth <= 860) === narrow && cam.w === canvas.clientWidth,
    'Desktop viewport did not settle');
  function checkLayout() {
    for (const el of document.querySelectorAll('#stick, #gyro, #af, #shutter, #camera .mobile')) {
      if (el.getClientRects().length) throw Error('Mobile control visible at ' + innerWidth + ': ' + (el.id || el.textContent));
    }
  }
  checkLayout();
  const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  for (const [letter, direction] of Object.entries({ w: 'up', a: 'left', s: 'down', d: 'right' })) {
    const start = cam.walked;
    key('keydown', letter);
    if (!keys.has(direction)) throw Error('Key not handled: ' + letter);
    if (letter === 'w') await waitFor(() => cam.walked > start, 'W did not move the player');
    key('keyup', letter);
    if (keys.size) throw Error('Movement stuck after key release');
  }
  key('keydown', 'f');
  await waitFor(() => hold?.type === 'key' && !travel, 'F did not raise the camera');
  checkLayout();
  const before = tele;
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, cancelable: true }));
  if (tele <= before) throw Error('Mouse wheel did not zoom in');
  key('keyup', 'f');
  await waitFor(() => !hold && !travel && !camera.classList.contains('aiming'), 'F release did not lower the camera');
  document.querySelector('#help').click();
  const help = document.querySelector('#panel').innerText;
  if (!dialog.open || !/右键/.test(help) || !/左键/.test(help) || /横握手机|摇杆|陀螺仪/.test(help)) {
    throw Error('Incorrect desktop help at ' + innerWidth);
  }
  // The game's close handler clears held keys. Let it finish before resizing.
  await new Promise(resolve => {
    dialog.addEventListener('close', resolve, { once: true });
    document.querySelector('#resume').click();
  });
  return innerWidth;
}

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
  assert.equal(app.getName(), require('./package.json').productName);
  assert.match(page.getTitle(), /旷野之翼/);
  assert.equal(app.getPath('sessionData'), app.getPath('userData'));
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
  if (canRender) {
    for (const [width, height] of [[800, 500], [1200, 680]]) {
      window.setContentSize(width, height);
      const actual = await page.executeJavaScript(`(${checkControls})(${width <= 860})`, true);
      console.log('Passed desktop controls at width', actual);
    }
  }
  // Exercise the actual game export functions but keep the dialog and files
  // out of the player's Downloads folder.
  async function exportFile(ext, action) {
    const file = path.join(app.getPath('userData'), 'test.' + ext);
    const saved = new Promise((resolve, reject) => {
      page.session.once('will-download', (event, item) => {
        const name = item.getFilename();
        if (event.defaultPrevented || !name.startsWith('旷野之翼-') || !name.endsWith('.' + ext)) {
          event.preventDefault();
          reject(Error('Rejected ' + ext + ' download: ' + name));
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
