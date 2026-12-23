import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packager } from '@electron/packager'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const testVersion = process.argv[2] === '--lifecycle-test-version' ? process.argv[3] : undefined
if (process.argv.length > 2 && (!testVersion || process.argv.length !== 4 ||
    !['0.9.9', '1.0.0', '1.0.1'].includes(testVersion))) {
  throw new Error('Use --lifecycle-test-version with 0.9.9, 1.0.0 or 1.0.1 for synthetic packages.')
}
if (testVersion) pkg.version = testVersion
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Windows x64 is required.')
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(pkg.version)) {
  throw new Error('A stable SemVer version is required.')
}
const output = join(root, 'artifacts', testVersion ? 'lifecycle-test' : 'velopack', 'win-x64', pkg.version)
try {
  await stat(output)
  throw new Error('Output already exists. Preserve or move the existing release before packaging.')
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const lab = await mkdtemp(join(tmpdir(), 'HromadaHR-package-'))
const stage = join(lab, 'stage')
const releases = join(lab, 'releases')
try {
  await mkdir(stage)
  for (const name of ['dist', 'dist-electron', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    await cp(join(root, name), join(stage, name), { recursive: true })
  }
  if (testVersion) {
    await writeFile(join(stage, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
  }
  // The frozen install supplies Windows x64 native prebuilds without compiling them.
  execFileSync(process.env.ComSpec || 'cmd.exe', [
    '/d', '/s', '/c', 'pnpm install --prod --frozen-lockfile --node-linker=hoisted --ignore-scripts',
  ], { cwd: stage, stdio: 'inherit' })
  const [app] = await packager({
    dir: stage, out: join(lab, 'packed'), name: 'HromadaHR', executableName: 'HromadaHR',
    platform: 'win32', arch: 'x64', electronVersion: pkg.devDependencies.electron,
    icon: join(root, 'assets', 'hromadahr.ico'), asar: false, prune: false,
    // Omit build sources and prebuilds for other operating systems.
    ignore: [
      /[\\/]node_modules[\\/]koffi[\\/](doc|vendor)([\\/]|$)/,
      /[\\/]node_modules[\\/]better-sqlite3[\\/](src|deps)([\\/]|$)/,
      /[\\/]node_modules[\\/]better-sqlite3[\\/]prebuilds[\\/](?!win32-x64\.node$)/,
      /[\\/]node_modules[\\/]velopack[\\/]lib[\\/]native[\\/](?!velopack_nodeffi_win_x64_msvc\.node$)/,
    ],
  })
  const assets = join(app, 'resources', 'assets')
  await mkdir(assets, { recursive: true })
  for (const name of ['hromadahr.ico', 'hromadahr.png', 'hromadahr.svg']) {
    await cp(join(root, 'assets', name), join(assets, name))
  }

  // Exercise native modules using the packaged Electron runtime, without opening a window or profile.
  const smoke = `
    const {createRequire}=require('node:module');
    const {join}=require('node:path');
    const req=createRequire(join(process.env.HR_PACKAGE_APP,'resources','app','package.json'));
    const db=new (req('better-sqlite3'))(':memory:');
    if(db.pragma('integrity_check',{simple:true})!=='ok') throw Error('SQLite');
    db.close();
    req('koffi').load('kernel32.dll').func('uint32_t GetCurrentProcessId(void)')();
    if(typeof req('velopack').VelopackApp.build!=='function') throw Error('Velopack');
  `
  execFileSync(join(app, 'HromadaHR.exe'), ['-e', smoke], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', HR_PACKAGE_APP: app }, stdio: 'inherit',
  })
  execFileSync('dotnet', ['tool', 'restore'], { cwd: root, stdio: 'inherit' })
  execFileSync('dotnet', [
    'tool', 'run', 'vpk', '--', 'pack', '--packId', 'local.hromadahr', '--packTitle', 'HromadaHR',
    '--packVersion', pkg.version, '--packDir', app, '--mainExe', 'HromadaHR.exe',
    '--runtime', 'win-x64', '--channel', 'win-x64', '--outputDir', releases,
    '--icon', join(root, 'assets', 'hromadahr.ico'),
    '--splashImage', join(root, 'assets', 'installer-splash.png'), '--splashProgressColor', '#6F5AA5',
    '--shortcuts', 'Desktop,StartMenuRoot', '--noPortable', '--skip-updates',
  ], { cwd: root, stdio: 'inherit' })
  const files = await readdir(releases)
  if (!files.includes('local.hromadahr-win-x64-Setup.exe') ||
      !files.includes(`local.hromadahr-${pkg.version}-win-x64-full.nupkg`)) {
    throw new Error('Expected installer or full package is missing.')
  }
  await mkdir(resolve(output, '..'), { recursive: true })
  await cp(releases, output, { recursive: true, force: false, errorOnExist: true })
  if (testVersion) await writeFile(join(output, 'TEST-ONLY.txt'), 'Synthetic lifecycle test package. Do not distribute.\n')
  console.log(`Windows installer: ${join(output, 'local.hromadahr-win-x64-Setup.exe')}`)
} finally {
  await rm(lab, { recursive: true, force: true })
}
