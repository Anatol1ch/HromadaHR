import { execFileSync } from 'node:child_process'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [executable, feed, currentVersion] = process.argv.slice(2)
if (process.platform !== 'win32' || !executable || !feed || !currentVersion) {
  throw Error('Usage: node scripts/verify-update-main-ipc.mjs <installed-HromadaHR.exe> <local-feed> <version>')
}
const app = resolve(executable), localFeed = resolve(feed), project = resolve(fileURLToPath(new URL('..', import.meta.url)))
await Promise.all([app, localFeed].map(path => access(path)))
const code = `
  const { randomUUID } = require('node:crypto');
  const { tmpdir } = require('node:os');
  const { join } = require('node:path');
  const { pathToFileURL } = require('node:url');
  (async () => {
    const project = process.env.HR_PROJECT_ROOT;
    const [{ createProductionUpdates }, { registerIpcHandlers }] = await Promise.all([
      import(pathToFileURL(join(project, 'dist-electron/electron/updates/velopack.js'))),
      import(pathToFileURL(join(project, 'dist-electron/electron/ipc.js'))),
    ]);
    const userData = join(tmpdir(), 'hromadahr-main-update-check-' + randomUUID());
    const updates = createProductionUpdates(process.env.HR_CURRENT_VERSION, true, userData,
      () => true, process.env.HR_TEST_FEED, false);
    const handlers = new Map();
    const url = 'file:///hromadahr-main-ipc-check/index.html';
    const frame = { url };
    const contents = { mainFrame: frame, isDestroyed: () => false, send: () => {} };
    const window = { webContents: contents, isDestroyed: () => false };
    const inert = new Proxy({}, { get: () => () => null });
    registerIpcHandlers({ handle: (channel, handler) => handlers.set(channel, handler) }, () => window, url,
      () => ({ name: 'HromadaHR', version: process.env.HR_CURRENT_VERSION, mode: 'built' }),
      () => ({ state: 'ready', created: false, schemaVersion: 30 }), inert, () => {}, inert, inert,
      undefined, undefined, undefined, undefined, undefined, undefined, updates);
    const result = await handlers.get('updates:check')({ sender: contents, senderFrame: frame });
    if (!result?.ok || result.data?.state !== 'available' || result.data.currentVersion !== process.env.HR_CURRENT_VERSION ||
        result.data.targetVersion !== '1.0.1') throw Error('Main IPC check failed: ' + JSON.stringify(result));
    console.log(JSON.stringify({ ipc: 'updates:check', state: result.data.state,
      currentVersion: result.data.currentVersion, targetVersion: result.data.targetVersion,
      source: process.env.HR_TEST_FEED }, null, 2));
  })().catch(error => { console.error(error); process.exitCode = 1; });
`
execFileSync(app, ['-e', code], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', HR_PROJECT_ROOT: project,
  HR_TEST_FEED: localFeed, HR_CURRENT_VERSION: currentVersion }, stdio: 'inherit' })
