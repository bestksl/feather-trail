const path = require('node:path');
const fs = require('node:fs');

const version = process.env.APP_VERSION || require('../../package.json').version;
if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)) throw Error('Invalid APP_VERSION');
const game = path.resolve(__dirname, '../../dist/game');
for (const name of ['index.html', 'assets', 'credits']) {
  if (!fs.existsSync(path.join(game, name))) throw Error('Run npm run build:app in the repository root first');
}

module.exports = {
  appId: 'lab.lightwitness.feathertrail',
  productName: require('./package.json').productName,
  extraMetadata: { version },
  directories: { output: '../../dist/desktop' },
  files: ['main.cjs'],
  extraResources: [{ from: game, to: 'game' }],
  npmRebuild: false,
  mac: {
    target: 'dmg',
    category: 'public.app-category.games',
    icon: '../icons/icon.icns',
    identity: '-',
    hardenedRuntime: false,
    notarize: false
  },
  dmg: {
    artifactName: 'feather-trail_${version}_macos_${arch}.${ext}',
    sign: false
  },
  win: {
    target: 'nsis',
    icon: '../icons/icon.ico'
  },
  nsis: {
    artifactName: 'feather-trail_${version}_windows_${arch}.${ext}',
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    differentialPackage: false
  }
};
