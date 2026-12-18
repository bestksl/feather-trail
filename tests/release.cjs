const assert = require('node:assert/strict');
const {resolveVersion, downloads, releaseNotes} = require('../packaging/release.cjs');
const branch = {GITHUB_REF_TYPE:'branch', GITHUB_REF:'refs/heads/main'};
const dispatch = (options = {}) => resolveVersion({...branch, ...options}, '0.1.0');
const tag = name => resolveVersion({GITHUB_REF_TYPE:'tag', GITHUB_REF_NAME:name}, '0.1.0');
const beta = dispatch({BETA:'1'});
assert.deepEqual(beta, {version:'0.1.0-beta.1', code:1001, prerelease:true});
assert.deepEqual(tag('v0.1.0-beta.1'), beta);
assert.deepEqual(tag('v0.1.0'), dispatch());
assert.deepEqual(tag('v1.23.4'), {version:'1.23.4', code:1023005, prerelease:false});
assert.deepEqual(dispatch({BETA:'1', ANDROID_RUN:'123'}), beta);
for (const name of ['0.1.0', 'v00.1.0', 'v0.1.0-beta.0', 'v1.2.3-beta.01', 'v1.2.3/extra']) {
  assert.throws(() => tag(name));
}
for (const options of [{BETA:'1', GITHUB_REF:'refs/heads/other'}, {BETA:'01'}, {ANDROID_RUN:'12'}, {BETA:'2', ANDROID_RUN:'x'}]) {
  assert.throws(() => dispatch(options));
}
for (const {version} of [beta, tag('v1.23.4')]) {
  const names = downloads(version);
  const files = ['windows_x64.exe', 'macos_arm64.dmg', 'macos_x64.dmg', 'android_universal.apk', 'web_offline.zip'];
  assert.deepEqual(Object.values(names), files.map(suffix => 'feather-trail_' + version + '_' + suffix));
  const env = {APP_VERSION:version, GITHUB_REPOSITORY:'light-witness-lab/feather-trail', GITHUB_RUN_ID:'123'};
  const notes = releaseNotes({...env, APK_VARIANT:'Debug'});
  assert.ok(notes.includes('旷野之翼'));
  for (const name of [...Object.values(names), 'SHA256SUMS.txt']) assert.ok(notes.includes('/releases/download/v' + version + '/' + name + ')'));
  assert.ok(notes.includes('临时测试签名'));
  assert.ok(releaseNotes({...env, APK_VARIANT:'Release'}).includes('正式签名'));
}
console.log('Passed release version, channel, Android code and all five download names.');
