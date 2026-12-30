// Exercise the live mixer through its public API without a browser or device.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const nodes = [];
let ctx, visibility, targets = 0, starts = 0;
function param() {
  return {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  setTargetAtTime(value, t, decay) {
    assert.ok(Number.isFinite(value) && t === ctx.currentTime && decay > 0);
    this.value = value;
    targets++;
  }};
}
function node() {
  const n = {gain:param(), frequency:param(), Q:param(), pan:param(),
    connect(out) { this.out = out; }, disconnect() {}, start() { starts++; }, stop() {}};
  nodes.push(n);
  return n;
}
class Audio {
  constructor() { ctx = this; this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; }
  createBuffer(c, n) { return {getChannelData:() => new Float32Array(n)}; }
  createGain = node; createBufferSource = node; createBiquadFilter = node; createStereoPanner = node;
  async decodeAudioData() { return {duration:1}; }
}
const window = {AudioContext:Audio, XUNYU_ASSETS:{call0:'data:;base64,AA=='}};
const document = {hidden:false, addEventListener(name, fn) {
  if (name === 'visibilitychange') visibility = fn;
}};
const Catalog = [{latin:'mock'}];
const source = fs.readFileSync(path.join(__dirname, '../web/sound.js'), 'utf8');
vm.runInNewContext(source, {
  window, document, Catalog, Recordings:Catalog, atob, AbortController,
  Beiyan:{waterDist:x => 1 - x}, clearTimeout() {}, setTimeout() {}
});
const sound = window.BirdSound;
const cam = {place:8, x:0, z:0, yaw:0};
const wind = () => sound.breeze(1, 1, 1, false);
const tick = () => { ctx.currentTime += .2; };

// Keep the output suspended through the initial input handler, just as a
// browser does while waiting for the audio device to start.
async function firstGesture() {
  function page(mode) {
    const userActivation = {hasBeenActive:false, isActive:false};
    let timer, idle, devices = 0, wake;
    class Device extends Audio {
      constructor() {
        if (mode === 'blocked' && !userActivation.isActive) throw Error('gesture required');
        super();
        devices++;
        if (!userActivation.isActive && mode !== 'allowed') this.state = 'suspended';
      }
      createOscillator = node;
      async suspend() { this.state = 'suspended'; }
      resume() { return new Promise(resolve => { wake = () => { this.state = 'running'; resolve(); }; }); }
    }
    const requestIdleCallback = fn => { idle = fn; };
    const win = {AudioContext:Device, XY_BOOT:{}, requestIdleCallback};
    const doc = {hidden:mode === 'hidden', readyState:'loading', addEventListener() {}};
    vm.runInNewContext(source, {
      window:win, document:doc, navigator:{userActivation}, requestIdleCallback,
      localStorage:{getItem:() => mode === 'muted' ? 'off' : null},
      matchMedia:() => ({matches:mode !== 'touch'}),
      clearTimeout() {}, setTimeout(fn) { timer = fn; }
    });
    timer?.();
    if (mode === 'fast') doc.readyState = 'interactive';
    idle?.();
    return {
      sound:win.BirdSound,
      get devices() { return devices; },
      press() {
        userActivation.hasBeenActive = userActivation.isActive = true;
        win.BirdSound.unlock();
      },
      resume() { wake(); }
    };
  }
  for (const mode of ['fast','muted','hidden','touch']) {
    assert.equal(page(mode).devices, 0, mode);
  }
  for (const mode of ['suspended','allowed','blocked']) {
    const before = starts, count = nodes.length;
    const p = page(mode);
    assert.equal(p.devices, mode === 'blocked' ? 0 : 1);
    assert.equal(nodes.length, count, 'no audio graph before input');
    p.press();
    assert.equal(p.devices, 1);
    p.sound.zoom();
    assert.equal(starts - before, 3, 'ambience and both lens noises');
    p.sound.shutter();
    assert.equal(starts - before, 10, 'first exposure includes both curtains');
    if (mode !== 'blocked') { p.resume(); await Promise.resolve(); }
    p.press();
    assert.equal(p.devices, 1);
    assert.equal(starts - before, 10, 'no repeated start');
    ctx.state = 'suspended';
    p.sound.shutter();
    assert.equal(starts - before, 10, 'no cues queued on later suspension');
  }
  console.log('PASS first gesture, muted, hidden, touch, cached page and gesture-only audio');
}

(async () => {
  sound.scene(8); wind();
  assert.equal(ctx, undefined, 'no unlock by wind');
  sound.unlock();
  const air = nodes.find(n => n.type === 'lowpass');
  const water = nodes.find(n => n.frequency.value === 2300).out;
  const level = () => air.out.gain.value;
  assert.equal(starts, 1, 'only the existing stereo noise bed');
  sound.breeze(0, 0, 0, false);
  const calm = level(), calmHz = air.frequency.value;
  tick(); sound.breeze(1, 0, 0, false);
  assert.ok(level() > calm && air.frequency.value > calmHz);
  const openHz = air.frequency.value, openLevel = level();
  tick(); sound.breeze(1, 1, 0, false);
  assert.ok(air.frequency.value > openHz && level() > openLevel && level() <= .08);
  const dryLevel = level();
  // Compare bank levels at the same audio time so ordinary wave movement cancels.
  sound.updateField(cam);
  const dryWater = water.gain.value, pan = water.out.pan.value;
  sound.scene(0); sound.scene(8); wind(); sound.updateField(cam);
  assert.ok(water.gain.value > dryWater && level() < dryLevel);
  assert.equal(water.out.pan.value, pan);
  const day = level();
  tick(); sound.breeze(1, 1, 1, true);
  assert.ok(level() < day && level() > 0);
  tick(); wind();
  const stable = targets, initial = nodes.length;
  for (let i = 0; i < 300; i++) { tick(); wind(); }
  assert.equal(targets, stable, 'steady inputs do not schedule redundant ramps');
  for (let i = 0; i < 1500; i++) { tick(); sound.breeze(Math.sin(i), i % 2, .5, false); }
  sound.breeze(NaN, Infinity, -1, false);
  assert.equal(nodes.length, initial);
  assert.equal(starts, 1);

  const job = sound.call(0, .4);
  await new Promise(resolve => setImmediate(resolve));
  const voice = nodes.find(n => n.buffer?.duration === 1);
  assert.ok(voice);
  tick(); wind();
  assert.ok(level() < day);
  assert.equal(voice.out.gain.value, .76);
  assert.equal(voice.out.out.pan.value, .4);
  voice.onended();
  assert.equal(await job, 'done');
  tick(); wind(); assert.equal(level(), day);
  for (const pause of ['muted', 'hidden', 'suspended']) {
    if (pause === 'muted') sound.enable(false);
    if (pause === 'hidden') { document.hidden = true; visibility(); }
    if (pause === 'suspended') ctx.state = 'suspended';
    const before = [nodes.length, starts, targets];
    tick(); sound.breeze(0, 0, 0, true);
    assert.deepEqual([nodes.length, starts, targets], before);
    if (pause === 'muted') sound.enable(true);
    if (pause === 'hidden') { document.hidden = false; visibility(); }
    if (pause === 'suspended') ctx.state = 'running';
    const resumed = targets;
    tick(); sound.breeze(0, 0, 0, true); tick(); wind();
    assert.ok(targets > resumed);
  }
  for (let i = 0; i < 9; i++) {
    sound.scene(i); tick(); wind();
    assert.ok(nodes.findLast(n => n.type === 'lowpass').out.gain.value <= .08);
  }
  console.log('PASS shared gust, foliage, bank, night, call ducking, pause/resume and stable audio graph');
  await firstGesture();
})().catch(err => { console.error(err); process.exitCode = 1; });
