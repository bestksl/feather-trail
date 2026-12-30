// Local field recordings with procedural movement, weather and camera sounds.
(() => {
  'use strict';
  let ctx, white, bus, captureMix, field, air, airLevel, water, loop, insects, chorus, suspendTimer;
  let enabled = true, unlocked = false, habitat = 0, lastZoom = -1, lastFocus = -1, lastFlight = -1;
  const rand = (min, max) => min + Math.random() * (max - min);
  const index = (i, length) => Math.abs(i | 0) % length;
  const active = () => enabled && unlocked && !document.hidden;
  let primed = false;
  // resume() can settle after the initial key or pointer event. Schedule that
  // gesture's own sounds on the paused clock so they start with the ambience.
  const audible = () => active() && bus && (ctx.state === 'running' ||
    primed && ctx.state === 'suspended' && navigator.userActivation.isActive);
  const volumeOf = v => Math.max(0, Math.min(1, Number(v) || 0));

  // A cold output device can block the first Q press for over 100 ms. Only
  // prepare it during a desktop script download. Fast loads skip the work.
  // No sources or mixer are connected until the visitor's first gesture.
  function prepareOutput() {
    if (ctx || unlocked || !enabled || document.hidden || document.readyState !== 'loading' ||
        navigator.userActivation.hasBeenActive) return;
    try {
      if ((localStorage.getItem('xy:volume') ?? 'on') !== 'on') return;
      ctx = new window.AudioContext();
      primed = true;
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } catch (_) { /* A browser may require construction inside unlock(). */ }
  }
  if (window.XY_BOOT && window.AudioContext && window.requestIdleCallback &&
      navigator.userActivation && matchMedia('(pointer:fine)').matches) {
    setTimeout(() => {
      if (document.readyState === 'loading') requestIdleCallback(prepareOutput);
    }, 180);
  }

  function gain(level, out) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(out);
    return g;
  }

  function filter(type, hz, q, out) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(out);
    return f;
  }

  // A few clusters of cricket pulses, calculated once on entering night mode.
  // One looping stereo buffer avoids timers and per-chirp oscillator nodes.
  function summerNight() {
    if (!insects) {
      const hz = ctx.sampleRate;
      insects = ctx.createBuffer(2, hz * 6, hz);
      for (let side = 0; side < 2; side++) {
        const data = insects.getChannelData(side);
        for (let t = .14 + side * .46; t < 5.65; t += rand(.74, 1.29)) {
          const pitch = rand(3620, 3860) + side * 495, level = rand(.002, .004);
          for (let pulse = 0; pulse < 4; pulse++) {
            const start = Math.floor((t + .048 * pulse) * hz);
            for (let i = 0; i < hz * .033; i++) {
              const s = i / hz;
              data[start + i] = level * Math.sin(Math.PI * s / .033) ** 2
                * Math.sin(2 * Math.PI * (pitch + 1540 * s) * s);
            }
          }
        }
      }
    }
    chorus = ctx.createBufferSource();
    chorus.buffer = insects;
    chorus.loop = true;
    chorus.connect(field);
    chorus.start(ctx.currentTime);
  }

  const weather = [[560, .018], [430, .004], [720, .01], [510, .013], [480, .007], [355, .003], [570, .023], [510, .017], [540, .015]];
  let airHz, airVolume, waterScale = 1;
  // Use the gust moving the foliage. The existing noise loop does all the
  // work, with audio-rate smoothing between the world's sparse samples.
  function breeze(gust, foliage, shore, night) {
    if (!audible()) return;
    const t = ctx.currentTime, wind = volumeOf(gust);
    const leaves = volumeOf(foliage), bankEdge = volumeOf(shore);
    // The treetops rustle as the front arrives. Preserve the peak while
    // making lulls audible without turning up the ambient sound bus.
    const front = wind * wind * (3 - 2 * wind);
    const hz = weather[habitat][0] * .78 + front * 209 + leaves * (28 + front * 146);
    // Give an actual recording a little space without touching its envelope,
    // stereo position, or the bus shared by the shutter and video capture.
    const duck = current?.node ? .8 : 1;
    const level = (.053 + front * .02 + leaves * (.002 + front * .005) - bankEdge * .004)
      * (night ? .84 : 1) * duck;
    if (Math.abs(hz - airHz) >= 2) {
      air.frequency.setTargetAtTime(hz, t, .28);
      airHz = hz;
    }
    if (Math.abs(level - airVolume) >= .00025) {
      airLevel.gain.setTargetAtTime(level, t, duck < 1 ? .15 : .42);
      airVolume = level;
    }
    // Never synthesize a shore inland. listen() still owns distance and pan.
    waterScale = (.9 + bankEdge * (.04 + .06 * wind)) * (night ? .9 : 1) * duck;
  }

  let season=1;
  function scene(i, period=season) {
    stop();
    const next = index(i, weather.length);
    if (field && habitat === next && season === period) return;
    season = period;
    habitat = next;
    if (!bus) return;
    const t = ctx.currentTime, [hz, stream] = weather[habitat];
    airHz = hz;
    airVolume = .08;
    waterScale = 1;
    air.frequency.setTargetAtTime(airHz, t, .6);
    airLevel.gain.setTargetAtTime(airVolume, t, .6);
    bank=null;nextBank=0;
    water.gain.setTargetAtTime(stream*.12, t, .6);
    rapids.gain.setTargetAtTime(0,t,.38);
    waterPan?.pan.setTargetAtTime(0,t,.23);
    // Fade any in-progress calls and wingbeats with the old habitat.
    if (field) field.gain.setTargetAtTime(0, t, .023);
    if (chorus) { chorus.stop(t + .14); chorus = null; }
    field = gain(1, bus);
    if (habitat === 5 && season !== 3) summerNight();
  }

  function ambience() {
    if (!white) {
      white = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const data = white.getChannelData(c);
        for (let i = 0; i < data.length; i++) data[i] = rand(-1, 1);
      }
    }
    bus = gain(0, ctx.destination);
    if (captureMix) bus.connect(captureMix);
    bus.gain.setTargetAtTime(.8, ctx.currentTime, .015);
    loop = ctx.createBufferSource();
    loop.buffer = white;
    loop.loop = true;
    airLevel = gain(.08, bus);
    air = filter('lowpass', 500, .53, airLevel);
    waterPan = ctx.createStereoPanner?.();
    waterPan?.connect(bus);
    water = gain(.002, waterPan||bus);
    rapids = gain(0, waterPan||bus);
    loop.connect(filter('bandpass', 535, .72, rapids));
    loop.connect(air);
    loop.connect(filter('bandpass', 2300, 1.4, water));
    scene(habitat);
    loop.start();
  }

  function clearPrime() { primed = false; }
  function sync() {
    if (!active()) { stop(); releaseMotor(); }
    if (!ctx) return;
    if (active()) {
      clearTimeout(suspendTimer);
      if (primed) ctx.resume().then(clearPrime, clearPrime);
      else if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (!bus) ambience();
    } else if (bus) {
      const old = bus, t = ctx.currentTime;
      old.gain.setTargetAtTime(0, t, .01);
      loop.stop(t + .06);
      if (chorus) { chorus.stop(t + .06); chorus = null; }
      field = bus = null;
      // Disconnect the old mix so paused calls never replay on resume.
      setTimeout(() => old.disconnect(), 70);
      suspendTimer = setTimeout(() => {
        if (!active() && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 90);
    }
  }

  function unlock() {
    unlocked = true;
    if (!active()) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx) ctx = new Audio();
      sync();
    } catch (_) { enabled = false; }
  }

  function enable(value) {
    enabled = !!value;
    if (enabled && unlocked) unlock();
    else sync();
  }

  // Short attacks with exponential tails for both the lens and the birds.
  function voice(source, dest, start, length, peak, attack, offset = 0) {
    const v = gain(0, dest);
    v.gain.setValueAtTime(0, start);
    v.gain.linearRampToValueAtTime(peak, start + attack);
    v.gain.exponentialRampToValueAtTime(.00001, start + length);
    source.connect(v);
    if (offset) source.start(start, offset);
    else source.start(start);
    source.stop(start + length + .005);
  }

  function tone(start, length, peak, a, b = a, c = b, dest = bus, attack = .004) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(a, start);
    osc.frequency.exponentialRampToValueAtTime(b, start + length * .25);
    osc.frequency.exponentialRampToValueAtTime(c, start + length * .76);
    voice(osc, dest, start, length, peak, attack);
  }

  function noise(start, length, peak, hz, q = .9, attack = .001, dest = bus, endHz = hz) {
    const src = ctx.createBufferSource();
    src.buffer = white;
    const band = filter('bandpass', hz, q, dest);
    if (endHz !== hz) {
      band.frequency.setValueAtTime(hz, start);
      band.frequency.exponentialRampToValueAtTime(endHz, start + attack * 1.8);
    }
    voice(src, band, start, length, peak, attack, rand(.01, 2.6));
  }

  function position(pan) {
    if (!ctx.createStereoPanner) return field;
    const out = ctx.createStereoPanner();
    out.pan.value = Math.max(-1, Math.min(1, Number(pan) || 0));
    out.connect(field);
    return out;
  }

  // Seconds per downstroke. Keep the cadence species-specific even when a
  // visitor leaves its home scene. Only the two swimming ducks splash.
  const beats = [
    .086, .098, .088, .073, .09, .146, .23, .128, .14,
    .124, .078, .112, .102, .105, .091, .25, .139, .204,
    .092, .071, .119, .116, .113, .149, .269, .144, .172, .137, .115, .186, .218, .092, .101
  ];
  // The world triggers flight and song at the bird's actual position.
  function takeoff(id, pan = 0, volume = 1) {
    const v = volumeOf(volume);
    if (!v || !audible() || ctx.currentTime - lastFlight < .2) return;
    lastFlight = ctx.currentTime;
    const bird = index(id, beats.length);
    const out = gain(v * (bird === 27 || bird === 28 ? .6 : 1), position(pan));
    const beat = beats[bird] * rand(.94, 1.06);
    const pitch = Math.sqrt(.1 / beat) * rand(.94, 1.06);
    // A single scuff on lift-off, softened to a splash for the swimming ducks.
    if (bird === 7 || bird === 8) noise(lastFlight, .3, .112, 800, .65, .027, out, 1650);
    else noise(lastFlight, .112, .065, 3100, 1.2, .007, out, 1450);
    // A falling rush of air on the downstroke and a lighter feather rustle on recovery.
    let t = lastFlight + .018;
    const count = beat > .19 ? 3 : beat > .11 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const a = .79 ** i * rand(.93, 1.07);
      noise(t, beat * 1.08, .255 * a, 910 * pitch, .85, beat * .25, out, 245 * pitch);
      noise(t + beat * .38, beat * .72, .072 * a, 1610 * pitch, 1.1, beat * .13, out, 2640 * pitch);
      t += beat * rand(.94, 1.1);
    }
  }

  // A heel strike followed by the weight rolling onto the toes.
  let lastStep = -1, foot = 1;
  function footstep(surface = 'grass', speed = .7) {
    const v = volumeOf(speed);
    if (!v || !audible() || ctx.currentTime - lastStep < .12) return;
    const t = lastStep = ctx.currentTime;
    foot = -foot;
    const out = gain(v ** .75 * rand(.89, 1), position(foot * .15));
    const toe = t + rand(.097, .123) - .046 * v, p = rand(.91, 1.09);
    noise(t, .18, .234, 295 * p, .72, .012, out, 130 * p);
    tone(t, .148, .042, 126 * p, 82 * p, 65 * p, out, .009);
    if (surface === 'wood') {
      // A hollow plank rings briefly under a shoe.
      tone(t + .003, .212, .049, 182 * p, 174 * p, 173 * p, out);
      noise(t, .093, .145, 980 * p, 1.25, .004, out);
      noise(toe, .112, .135, 660 * p, 1.52, .007, out);
      tone(toe, .098, .025, 382 * p, 353 * p, 348 * p, out);
    } else if (surface === 'gravel') {
      // Small stones shift at slightly different times and pitches.
      noise(t, .19, .125, 1020 * p, .8, .016, out, 710);
      noise(toe, .154, .093, 1450 * p, .92, .019, out);
      for (let i = 0; i < 7; i++) {
        const start = (i < 4 ? t : toe) + rand(.003, .06);
        noise(start, rand(.026, .06), rand(.045, .099), rand(1700, 4600), 1.9, .002, out);
      }
    } else {
      // The blades brush the shoe, flatten, then spring back.
      noise(t, .22, .092, 1850 * p, .88, .027, out, 850);
      noise(toe, .196, .116, 640 * p, .78, .033, out, 1120);
      noise(toe + .04, .153, .046, 1930 * p, 1.18, .029, out, 3250);
    }
  }

  function shutter() {
    if (!audible()) return;
    const t = ctx.currentTime;
    // Two curtains, each with a high snap and a damped body resonance.
    for (const [dt, vol, pitch] of [[0, 1, 1], [.081, .78, .74]]) {
      noise(t + dt, .045, .48 * vol, 3700 * pitch);
      noise(t + dt + .007, .092, .46 * vol, 1120 * pitch, 1.2);
      tone(t + dt, .103, .18 * vol, 340 * pitch, 157 * pitch, 110 * pitch);
    }
    noise(t + .124, .114, .16, 1900, 2);
  }

  function focus() {
    if (!audible() || ctx.currentTime - lastFocus < .32) return;
    lastFocus = ctx.currentTime;
    for (const dt of [0, .066]) tone(lastFocus + dt, .086, .055, 1760);
  }

  function shuttle(stage) {
    if (!audible() || !field) return;
    const t = ctx.currentTime;
    field.gain.setTargetAtTime(stage === 'start' ? .15 : 1, t, .18);
    if (stage === 'start') {
      stop();
      tone(t, .9, .022, 110, 178, 240, bus, .18);
    } else if (stage === 'arrive') {
      tone(t, .36, .026, 202, 144, 88, bus, .04);
      noise(t + .08, .35, .035, 1300, .7, .06, bus, 620);
      noise(t + .29, .15, .052, 360);
    }
  }

  function zoom() {
    if (!audible() || ctx.currentTime - lastZoom < .075) return;
    lastZoom = ctx.currentTime;
    noise(lastZoom, .095, .069, 940, 2.4, .012);
    noise(lastZoom, .024, .045, 2800);
  }

  function success() {
    if (!audible()) return;
    [784, 988, 1319].forEach((hz, i) => tone(ctx.currentTime + .09 * i, .62, .075, hz));
  }

  // A species has one verified recording or no voice. Never reuse a model's call.
  function record(id) {
    const item = typeof Recordings === 'undefined' ? null : Recordings[id];
    return item && item.latin === Catalog[id]?.latin ? item : null;
  }
  const buffers = new Map();
  // Estimate the loudest syllables once per decoded clip. Silence between
  // phrases mustn't make a short call louder than a continuous trill.
  const trims = new WeakMap();
  function fieldTrim(buffer) {
    if (trims.has(buffer)) return trims.get(buffer);
    const stride = Math.max(1, Math.round(buffer.sampleRate * .05)), blocks = [];
    let peak = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0, k = 0; i < data.length; i += stride, k++) {
        let energy = 0;
        const end = Math.min(i + stride, data.length);
        for (let j = i; j < end; j++) {
          peak = Math.max(peak, Math.abs(data[j]));
          energy += data[j] * data[j];
        }
        blocks[k] = Math.max(blocks[k] || 0, Math.sqrt(energy / stride));
      }
    }
    blocks.sort((a, b) => b - a);
    const loud = .55 * blocks[0] + .45 * (blocks[3] ?? blocks[0]);
    const trim = Math.min(.86, .128 / Math.max(.001, loud), .66 / Math.max(.001, peak));
    trims.set(buffer, trim);
    return trim;
  }
  let current;
  async function loadClip(id, signal) {
    if (buffers.has(id)) {
      const hit = buffers.get(id);
      buffers.delete(id);
      buffers.set(id, hit);
      return hit;
    }
    const key = id === 'rally' ? id : 'call' + id;
    const data = window.XUNYU_ASSETS?.[key];
    let bytes;
    if (data) {
      const raw = atob(data.slice(data.indexOf(',') + 1));
      bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0)).buffer;
    } else {
      const url = window.XY_BOOT?.path(key + '.m4a') || 'assets/' + key + '.m4a';
      const res = await fetch(url, {signal});
      if (!res.ok) throw Error('clip ' + res.status);
      bytes = await res.arrayBuffer();
    }
    const decoded = await ctx.decodeAudioData(bytes);
    if (!signal.aborted) {
      if (buffers.size >= 10) buffers.delete(buffers.keys().next().value);
      buffers.set(id, decoded);
    }
    return decoded;
  }
  let motor, pendingMotor, driving = false, motorFailed = false;
  function prepareMotor() {
    if (!active() || !ctx || buffers.has('rally') || pendingMotor || motorFailed) return;
    pendingMotor = loadClip('rally', new AbortController().signal)
      .then(buffer => motor?.samples(buffer))
      .catch(() => { motorFailed = true; }) // Keep the RPM voice on unsupported codecs.
      .finally(() => { pendingMotor = null; });
  }
  function releaseMotor() {
    motor?.stop();
    motor = null;
  }
  function motorTick(r, ignition = false) {
    if (!driving || !active() || !bus) return;
    if (!motor) {
      motor = RallySound.create(ctx, bus, white, ignition);
      motor.samples(buffers.get('rally'));
      prepareMotor();
    }
    motor.update(r);
  }
  function motorStart(r, ignition = true) {
    releaseMotor();
    driving = true;
    motorFailed = false;
    motorTick(r, ignition);
  }
  function motorPark(r) {
    motor?.park(r);
  }
  function motorStop() {
    driving = false;
    releaseMotor();
  }
  function stop(reason = 'cancelled') {
    const job = current;
    if (!job) return;
    current = null;
    clearTimeout(job.timer);
    job.controller.abort();
    if (job.level && ctx.state === 'running') {
      const t = ctx.currentTime;
      const g = job.level.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
      else g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, .023);
      job.node.stop(t + .12);
    } else if (job.node) {
      job.node.onended = null;
      job.node.stop();
      job.node.disconnect();
    }
    job.resolve(reason);
  }
  // Positive on shore, negative over water. Use the same banks as the
  // landscape, including the separate island and mainland coordinate sets.
  function bankDistance(x,z,place=habitat){
    if(place===8)return Beiyan.waterDist(x,z);
    if(place===7)return Heng.waterDist(x,z);
    if(place===6)return z<144-Laoshan.gap?
      Math.min((1-Laoshan.radius(x,z))*438,(Laoshan.pondD(x,z)-1)*9):z-Laoshan.coast(x);
    if(place>=4){
      if(!Shushan.lakes)return (Shushan.lakeD(x,z)-1)*30;
      let best=Infinity;
      for(const l of Shushan.lakes){
        const dx=x-l.x,dz=z-l.z;
        const gap=l.radial?Math.hypot(dx,dz)-l.edge(Math.atan2(dz,dx)):
          (Math.hypot(dx/l.rx,dz/l.rz)-l.edge(Math.atan2(dz/l.rz,dx/l.rx)))*Math.min(l.rx,l.rz);
        best=Math.min(best,gap);
      }
      return best;
    }
    if(place===3)return (Trail.lake3D(x,z)-1)*32;
    const brook=Math.max(Trail.shore(z)-x,x-Trail.far(z,place));
    return place===2?Math.min((Trail.lake2D(x,z)-1)*36,Math.max(brook,z-163)):brook;
  }

  let nextBank=0,bank,waterPan,rapids,lastSplash=-1;
  function listen(cam,t){
    if(t<nextBank||cam.place!==habitat)return;
    nextBank=t+.14;
    const {x,z,yaw}=cam;
    if(!bank||(x-bank.x)**2+(z-bank.z)**2>.36){
      const d=bankDistance(x,z);
      const dx=bankDistance(x-1,z)-bankDistance(x+1,z),dz=bankDistance(x,z-1)-bankDistance(x,z+1);
      const scale=Math.max(1,Math.hypot(dx,dz));
      const near=1/(1+(Math.max(0,d)/(habitat===6?23:12))**2);
      bank={x,z,dx:dx/scale,dz:dz/scale,near,fall:0};
      // The low roar belongs to the foot of the weir and the intake,
      // not to the entire canal or every lake in the park.
      if(habitat===7){
        let u=Math.max(-497,Math.min(5,x))-x,v=12-z;
        if(u*u+v*v>(43-x)**2+(16-z)**2){u=43-x;v=16-z}
        const distance=Math.hypot(u,v);
        bank.fall=1/(1+(distance/31)**2);
        const blend=bank.fall*.87;
        bank.dx+=(u/Math.max(5,distance)-bank.dx)*blend;
        bank.dz+=(v/Math.max(5,distance)-bank.dz)*blend;
      }
      rapids.gain.setTargetAtTime(.076*bank.fall,t,.47);
    }
    const movement=1+.095*Math.sin(t*.87)+.055*Math.sin(t*1.73+1.7);
    const volume=(weather[habitat][1]*(.06+bank.near)*waterScale+bank.fall*.014)*movement;
    water.gain.setTargetAtTime(volume,t,.39);
    const pan=.68*(bank.dx*Math.cos(yaw)+bank.dz*Math.sin(yaw));
    waterPan?.pan.setTargetAtTime(pan,t,.16);
  }

  // Fired by the live flock, never by a second render for a saved photo.
  function splash(cam,event){
    if(!audible()||event.age<0||event.age>.13||ctx.currentTime-lastSplash<.32)return;
    const dx=event.x-cam.x,dz=event.z-cam.z,d=Math.hypot(dx,dz,event.y-cam.y);
    if(d>30)return;
    const pan=(dx*Math.cos(cam.yaw)+dz*Math.sin(cam.yaw))/Math.max(d,1);
    const volume=(event.king?.042:.021)/(1+(d/8)**2);
    lastSplash=ctx.currentTime;
    noise(lastSplash,.3,volume,1350,1.1,.024,position(pan),510);
  }

  // Only update the sound already in the world. Changing a bearing cue
  // must never seek, amplify or cancel a field recording.
  function updateField(cam) {
    if(cam&&audible())listen(cam,ctx.currentTime);
    const job = current;
    if (!job?.spatial || ctx.currentTime < job.nextUpdate) return;
    const t = ctx.currentTime;
    job.nextUpdate = t + .08;
    const {pan, volume} = job.spatial();
    job.panner.pan?.setTargetAtTime(pan, t, .075);
    job.level.gain.setTargetAtTime(volumeOf(volume) * .76, t, .17);
  }
  function call(id, pan = 0, volume = 1, options = {}) {
    if (options.ambient && (current || !audible())) return Promise.resolve('skipped');
    stop();
    if (!record(id)) return Promise.resolve('missing');
    if (!active() || !ctx || !volumeOf(volume)) return Promise.resolve('muted');
    return new Promise(resolve => {
      const job = current = {controller:new AbortController(), resolve};
      job.timer = setTimeout(() => { if (current === job) stop('failed'); }, 15000);
      const resume = audible() ? Promise.resolve() : ctx.resume();
      Promise.all([loadClip(id, job.controller.signal), resume]).then(([buffer]) => {
        if (current !== job) return;
        if (!audible() || (options.valid && !options.valid())) return stop();
        clearTimeout(job.timer);
        const src = job.node = ctx.createBufferSource();
        src.buffer = buffer;
        const panner = position(pan);
        const level = gain(volumeOf(volume) * .76, panner);
        if (options.ambient) {
          // Keep the soft clip edges independent of distance automation.
          const envelope = gain(0, level);
          const trim = fieldTrim(buffer), t = ctx.currentTime, d = buffer.duration;
          const rise = Math.min(.58, d / 4), fall = Math.min(.88, d / 3);
          envelope.gain.setValueAtTime(0, t);
          envelope.gain.linearRampToValueAtTime(.18 * trim, t + .3 * rise);
          envelope.gain.linearRampToValueAtTime(.82 * trim, t + .7 * rise);
          envelope.gain.linearRampToValueAtTime(trim, t + rise);
          envelope.gain.setValueAtTime(trim, t + d - fall);
          envelope.gain.linearRampToValueAtTime(.18 * trim, t + d - .3 * fall);
          envelope.gain.linearRampToValueAtTime(0, t + d);
          src.connect(envelope);
          Object.assign(job, {panner, level, spatial:options.spatial, nextUpdate:t});
        } else src.connect(level);
        src.onended = () => {
          src.disconnect();
          if (current === job) { current = null; resolve('done'); }
        };
        src.start();
        options.started?.();
      }).catch(() => { if (current === job) stop('failed'); });
    });
  }

  document.addEventListener('visibilitychange', sync);
  // Tap the same master gain as the speakers, including mute and scene changes.
  function capture() {
    if (!audible() || !ctx.createMediaStreamDestination || captureMix) return;
    const mix = ctx.createMediaStreamDestination();
    bus.connect(mix);
    captureMix = mix;
    const [track] = mix.stream.getAudioTracks();
    return {track, close() {
      if (captureMix !== mix) return;
      captureMix = null;
      bus?.disconnect(mix);
      track.stop();
    }};
  }
  window.BirdSound = { prepareMotor, motorStart, motorTick, motorPark, motorStop,
    shuttle, unlock, capture, enable, focus, shutter, success, zoom, scene, takeoff, footstep,
    record, call, stop, splash, updateField, breeze, bankDistance };
})();
