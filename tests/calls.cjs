// python3 tests/loopback.py tests/calls.cjs
// node tests/calls.cjs file:///absolute/path/to/旷野之翼.html
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const rows = require('../art/recordings.json');
const url = new URL(process.argv[2]);
const offline = url.protocol === 'file:';
assert.ok(offline || (url.protocol === 'http:' && url.hostname === '127.0.0.1'));
const missing = [47, 51];
const aliases = new Map([
  ['Parus minor', 'Parus cinereus minor'],
  ['Botaurus cinnamomeus', 'Ixobrychus cinnamomeus'],
  ['Thinornis placidus', 'Charadrius placidus'],
  ['Anarhynchus veredus', 'Charadrius veredus'],
  ['Phylloscopus occisinensis', 'Phylloscopus affinis occisinensis']
]);

function audit({names, records, available, files}) {
  assert.equal(names.length, 360);
  assert.equal(records.length, names.length);
  assert.deepEqual(available.flatMap((ok, i) => ok ? [] : [i]), missing);
  assert.equal(rows.length, 358);
  for (const field of ['id', 'url', 'sha256', 'originalSha256']) {
    assert.equal(new Set(rows.map(r => r[field])).size, rows.length, 'duplicate ' + field);
  }
  for (const id of missing) assert.equal(records[id], null);
  const dir = path.join(__dirname, '../web/assets');
  const expected = rows.map(r => 'call' + r.id + '.m4a').sort();
  assert.deepEqual(fs.readdirSync(dir).filter(f => /^call\d+\.m4a$/.test(f)).sort(), expected);
  assert.deepEqual(files.sort(), expected);
  for (const row of rows) {
    const {id, latin, taxon, author, url, license, licenseUrl, duration} = row;
    assert.equal(names[id], latin, 'catalog ' + id);
    if (taxon.split(' ').slice(0, 2).join(' ') !== latin) {
      assert.equal(aliases.get(latin), taxon, 'source taxon ' + id);
      assert.match(row.taxonomyUrl, /^https:\/\/(www\.birds\.cornell\.edu|avibase\.bsc-eoc\.org)\//);
    }
    assert.ok(author.trim(), 'author ' + id);
    assert.match(url, /^https:\/\/(www\.inaturalist\.org\/observations|xeno-canto\.org)\/\d+$/);
    assert.match(license, /^(CC0 1\.0|CC BY(-NC)?(-SA)? [34]\.0)$/);
    const [, code, version] = license.split(' ');
    const terms = version ? 'licenses/' + code.toLowerCase() + '/' + version : 'publicdomain/zero/1.0';
    assert.equal(licenseUrl, 'https://creativecommons.org/' + terms + '/');
    const meta = {latin, author, url, license, licenseUrl, duration};
    if ('behavior' in row) meta.behavior = row.behavior;
    assert.deepEqual(records[id], meta, 'published metadata ' + id);
    assert.match(row.originalSha256, /^[a-f0-9]{64}$/);
    const bytes = fs.readFileSync(path.join(dir, 'call' + id + '.m4a'));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, 'file ' + id);
  }
}

// Tap the live Web Audio graph without replacing playback, the decoder or the panner.
function instrument() {
  const probe = window.probe = {decoded: 0, started: 0, stopped: 0};
  const buffers = new WeakSet();
  const base = BaseAudioContext.prototype, source = AudioBufferSourceNode.prototype;
  const decode = base.decodeAudioData, panner = base.createStereoPanner;
  base.decodeAudioData = function(...args) {
    if (this instanceof OfflineAudioContext) return decode.apply(this, args);
    probe.decoded++;
    return decode.apply(this, args).then(buffer => { buffers.add(buffer); return buffer; });
  };
  for (const [method, counter] of [['start','started'], ['stop','stopped']]) {
    const original = source[method];
    source[method] = function(...args) {
      if (buffers.has(this.buffer)) probe[counter]++;
      return original.apply(this, args);
    };
  }
  base.createStereoPanner = function() {
    const node = panner.call(this);
    if (probe.measure) {
      const split = this.createChannelSplitter(2);
      node.connect(split);
      probe.channels = [0, 1].map(side => {
        const analyser = this.createAnalyser();
        analyser.fftSize = 8192;
        split.connect(analyser, side);
        return analyser;
      });
    }
    return node;
  };
}

async function guide(page, requests) {
  const counts = () => page.evaluate(() => [probe.decoded, probe.started, probe.stopped]);
  const open = async id => {
    await page.fill('#findBird', String(id + 1));
    await page.click('#guideGrid [data-id="' + id + '"]');
    const row = rows.find(r => r.id === id);
    if (row) {
      assert.deepEqual(await page.locator('#voiceCredit a').evaluateAll(list => list.map(a => a.href)),
        [row.url, row.licenseUrl]);
      assert.ok((await page.textContent('#voiceCredit')).includes(row.author));
    }
  };
  const play = async () => {
    await page.click('#hear');
    await page.waitForSelector('#hear[aria-pressed=true]:has-text("停止试听")');
  };
  await page.click('#homeGuide');
  await open(0);
  assert.deepEqual(await counts(), [0, 0, 0]);
  assert.deepEqual(requests, [], 'audio requested before preview');
  await play();
  assert.deepEqual(await counts(), [1, 1, 0]);
  await page.click('#hear');
  await page.waitForSelector('#hear[aria-pressed=false]');
  assert.deepEqual(await counts(), [1, 1, 1]);
  await play();
  await page.click('#back');
  assert.deepEqual(await counts(), [1, 2, 2], 'return to list must cancel replay');
  await open(359);
  await play();
  assert.deepEqual(await counts(), [2, 3, 2]);
  await page.click('#back');
  assert.deepEqual(await counts(), [2, 3, 3]);
  for (const id of missing) {
    await open(id);
    assert.equal(await page.locator('#hear').count(), 0);
    assert.match(await page.textContent('#voiceCredit'), /暂无可用的同种实录/);
    assert.equal(await page.evaluate(i => BirdSound.call(i), id), 'missing');
    await page.click('#back');
  }
  assert.deepEqual(await counts(), [2, 3, 3]);
  assert.deepEqual(requests, offline ? [] : ['call0.m4a', 'call359.m4a']);
}

async function stereo(page) {
  for (const pan of [-1, 1]) {
    await page.evaluate(pan => {
      probe.measure = true;
      probe.channels = null;
      probe.job = BirdSound.call(0, pan);
    }, pan);
    const sample = await page.waitForFunction(() => {
      if (!probe.channels) return false;
      const values = probe.channels.map(node => {
        const data = new Float32Array(node.fftSize);
        node.getFloatTimeDomainData(data);
        return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
      });
      return Math.max(...values) > .003 && values;
    }, null, {timeout: 6000});
    const levels = await sample.jsonValue();
    const loud = pan < 0 ? 0 : 1;
    assert.ok(levels[loud] > levels[1 - loud] * 10, 'pan ' + pan + ' RMS ' + levels);
    assert.equal(await page.evaluate(() => { BirdSound.stop(); return probe.job; }), 'cancelled');
  }
}

async function decodeAll(page) {
  // Decode in bounded batches. Hash the bytes that Chrome actually received,
  // including assets embedded in a single-file export.
  return page.evaluate(async clips => {
    const ctx = new OfflineAudioContext(1, 1, 32000);
    const levels = [];
    async function check({id, duration, sha256}) {
      const key = 'call' + id;
      const data = window.XUNYU_ASSETS?.[key];
      const bytes = data
        ? Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)).buffer
        : await (await fetch(XY_BOOT.path(key + '.m4a'))).arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(hash), v => v.toString(16).padStart(2, '0')).join('');
      if (hex !== sha256) throw Error(key + ' browser hash mismatch');
      const buffer = await ctx.decodeAudioData(bytes);
      if (buffer.numberOfChannels !== 1 || Math.abs(buffer.duration - duration) > .16) {
        throw Error(key + ' channels/duration ' + buffer.numberOfChannels + '/' + buffer.duration);
      }
      const pcm = buffer.getChannelData(0);
      let energy = 0;
      for (let i = 0; i < pcm.length; i++) energy += pcm[i] ** 2;
      const rms = Math.sqrt(energy / pcm.length);
      if (!Number.isFinite(rms) || rms < .003) throw Error(key + ' invalid RMS ' + rms);
      levels.push(rms);
    }
    for (let i = 0; i < clips.length; i += 6) await Promise.all(clips.slice(i, i + 6).map(check));
    return {count: levels.length, minRms: Math.min(...levels)};
  }, rows.map(({id, duration, sha256}) => ({id, duration, sha256})));
}

(async () => {
  const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined, headless:true, args:['--disable-background-networking']});
  try {
    const page = await browser.newPage({offline, serviceWorkers:'block', reducedMotion:'reduce',
      viewport:{width:1366, height:768}});
    const errors = [], requests = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.protocol !== url.protocol || u.origin !== url.origin) {
        errors.push(u.href.slice(0,100));
        return route.abort();
      }
      const file = u.pathname.split('/').pop();
      if (/\.m4a$/.test(file)) requests.push(file);
      return route.continue();
    });
    await page.addInitScript(instrument);
    await page.goto(url.href);
    await page.waitForSelector('#homeGuide:enabled');
    audit(await page.evaluate(() => ({
      names: Catalog.map(r => r.latin), records: Recordings,
      available: Catalog.map((_, id) => !!BirdSound.record(id)),
      files: window.XUNYU_ASSETS
        ? Object.keys(XUNYU_ASSETS).filter(k => /^call\d+$/.test(k)).map(k => k + '.m4a')
        : Object.keys(XY_FILES.rev).filter(k => /^call\d+\.m4a$/.test(k))
    })));
    await guide(page, requests);
    await stereo(page);
    const stats = await decodeAll(page);
    assert.equal(stats.count, rows.length);
    if (offline) assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log(offline ? 'Offline' : 'Loopback', stats.count + '/360 clips verified, minimum RMS',
      stats.minRms.toFixed(4), 'guide, lazy loading, cache, cancellation, missing calls and stereo passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
