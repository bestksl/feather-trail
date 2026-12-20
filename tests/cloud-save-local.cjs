'use strict';

// Run via python3 deploy/cloud-save-sim.py --verify-client. The simulator
// owns both servers and destroys its synthetic credentials and DB on exit.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const [revision, roomURL, relayURL, fixtureFile] = process.argv.slice(2);
assert.match(revision ?? '', /^[0-9a-f]{40}$/);
for (const endpoint of [roomURL, relayURL]) {
  assert.match(endpoint ?? '', /^http:\/\/127\.0\.0\.1:\d+$/);
}
assert.ok(fixtureFile, 'use the private fixtures file printed by cloud-save-sim.py');

const root = join(__dirname, '..');
const fixtures = JSON.parse(readFileSync(fixtureFile, 'utf8'));
const success = message => console.log(`PASS ${message}`);

function moduleAt(path, loadDependency) {
  const source = execFileSync('git', ['show', `${revision}:${path}`], {cwd: root, encoding: 'utf8'});
  assert.ok(source === readFileSync(join(root, path), 'utf8'),
    `${path} differs from the frozen client revision ${revision}`);
  const module = {exports: {}};
  new Function('module', 'require', source)(module, loadDependency);
  return module.exports;
}

const shared = moduleAt('web/cloudsave.js');
const createCloud = moduleAt('minigame/src/cloud.js', name => {
  assert.equal(name, './cloudsave.js');
  return shared;
});

async function request(origin, path, method, headers, body) {
  const response = await fetch(origin + path, {
    method, headers, redirect: 'error', signal: AbortSignal.timeout(5000),
    body: body ? JSON.stringify(body) : undefined,
  });
  return {statusCode: response.status, data: await response.json()};
}

function webClient(fixture) {
  return async (route, body) => {
    const path = route.startsWith('/') ? route : shared.path + route;
    const headers = {Cookie: fixture.cookie, Origin: roomURL};
    if (body) headers['Content-Type'] = 'application/json';
    const reply = await request(roomURL, path, body ? 'POST' : 'GET', headers, body);
    return shared.error(reply.data, reply.statusCode);
  };
}

function miniClient(fixture) {
  const storage = new Map();
  let dropSave = false, firstToken, rebases = 0;
  const client = createCloud({
    login: async () => ({code: `synthetic-client-${fixture}`}),
    getStorageSync: key => structuredClone(storage.get(key)),
    setStorageSync: (key, value) => storage.set(key, structuredClone(value)),
    cloud: {
      init() {},
      async callContainer({path, method, header, data}) {
        const reply = await request(relayURL, path, method, {
          ...header, 'X-WX-APPID': 'fixture-local', 'X-Cloud-Fixture': fixture,
        }, data);
        if (path === shared.path + 'session' && !firstToken) firstToken = reply.data.session?.token;
        if (reply.data.code === 'revision_stale') rebases++;
        if (dropSave && path === shared.path + 'save' && method === 'POST' && reply.statusCode === 200) {
          dropSave = false;
          throw Error('synthetic response loss after successful HTTP commit');
        }
        return reply;
      },
    },
  }, {env: 'candidate-local', service: 'synthetic-relay'}, () => {});
  return {
    client,
    loseSaveResponse: () => { dropSave = true; },
    initialToken: () => firstToken,
    rebases: () => rebases,
  };
}

async function bind(device, web, fixture) {
  const {client} = device;
  await client.login();
  await client.startLink();
  const body = {schemaVersion: 1, code: client.challenge.code};
  const preview = await web('link/preview', body);
  assert.equal(preview.target.id, fixture.uid);
  assert.equal(preview.canLink, true);
  await web('link/confirm', body);
  await client.linkState();
  await client.finishLink();
  assert.equal(client.snapshot.user.id, fixture.uid);
}

function legacyFixture(variant) {
  const suffix = variant === 'b' ? '-b' : '';
  return JSON.parse(readFileSync(join(root, 'room', 'testdata', 'cloud', `legacy-storage-sample${suffix}.json`), 'utf8'));
}

const route = 'web/album';
const photos = snapshot => snapshot.album.photos.map(({id}) => id);

async function main() {
  console.log(`Client source commit ${revision}`);
  const webA = webClient(fixtures.a);
  const webB = webClient(fixtures.b);
  const a = miniClient('a');
  const b = miniClient('b');
  await bind(a, webA, fixtures.a);
  await bind(b, webB, fixtures.b);
  const oldToken = await request(relayURL, shared.path + 'status', 'GET', {
    Authorization: `Bearer ${a.initialToken()}`, 'X-WX-APPID': 'fixture-local', 'X-Cloud-Fixture': 'a',
  });
  assert.equal(oldToken.statusCode, 401);
  assert.equal(oldToken.data.code, 'session_revoked');
  const device = miniClient('a');
  await device.client.login();
  assert.equal(device.client.snapshot.user.albumKey, a.client.snapshot.user.albumKey);
  success('binding, source token revocation, second device identity');

  const before = await webA(route);
  const legacy = legacyFixture('a');
  a.loseSaveResponse();
  await assert.rejects(() => a.client.importLegacy(legacy), /synthetic response loss/);
  const committed = await webA(route);
  assert.equal(committed.revision, before.revision + 1);
  await a.client.importLegacy(legacy);
  assert.equal(a.client.snapshot.revision, committed.revision);
  assert.equal(a.client.snapshot.preferences.optic, '640');
  assert.equal(a.client.ownsLegacy(), true);
  await b.client.importLegacy(legacyFixture('b'));
  assert.equal(b.client.snapshot.preferences.optic, '428');
  assert.equal(photos(await webA(route)).length, 3);
  assert.equal(photos(await webB(route)).length, 3);
  assert.ok(photos(b.client.snapshot).every(id => !photos(a.client.snapshot).includes(id)));
  const journal = await webA('/api/me');
  assert.ok(journal.birds.some(bird => bird.bird === 18 && bird.score === 92 && bird.site === 2));
  success('lost import response, idempotent retry, cross-device Web journal, isolated old archives');

  const localWeb = shared.photo({id: 'candidate-web-photo', bird: 19, src: 'synthetic local image'});
  assert.ok(!Object.hasOwn(localWeb, 'src'));
  let webRebases = 0;
  await shared.save(webA, route, () => webA(route), before, {uid: fixtures.a.uid, album: {photos: [localWeb]}},
    () => { webRebases++; });
  assert.equal(webRebases, 1);
  await device.client.load();
  assert.ok(photos(device.client.snapshot).includes(localWeb.id));

  // Force the real client to submit one stale operation by adding a Web
  // preference write between the client's revision selection and retry.
  const baseRevision = device.client.snapshot.revision;
  await webA('/api/preferences', {uid: fixtures.a.uid, skin: 'mist'});
  device.client.enqueue({baseRevision, album: {deletedPhotos: [localWeb.id], photos: [{id: 'candidate-wx-photo'}]}});
  await device.client.flush();
  assert.equal(device.rebases(), 1);
  const second = await webA(route);
  assert.ok(second.album.deletedPhotos.includes(localWeb.id));
  assert.ok(photos(second).includes('candidate-wx-photo'));

  await shared.save(webA, route, () => webA(route), second, {
    uid: fixtures.a.uid, album: {deletedPhotos: ['candidate-wx-photo']},
  });
  a.client.enqueue({album: {photos: [{id: 'candidate-wx-photo'}]}});
  await a.client.flush();
  assert.ok(!photos(a.client.snapshot).includes('candidate-wx-photo'));
  assert.ok(a.client.snapshot.album.deletedPhotos.includes('candidate-wx-photo'));
  await assert.rejects(() => webB(route, {
    schemaVersion: 1, uid: fixtures.a.uid, generation: 1, opId: 'candidate-old-web-page', album: {photos: [localWeb]},
  }), {code: 'account_changed'});
  assert.ok(photos(await webB(route)).every(id => !id.startsWith('candidate-')));
  success('Web and WeChat revision retries, bidirectional album edits, tombstones, account switch isolation');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
