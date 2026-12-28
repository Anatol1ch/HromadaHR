import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packager } from '@electron/packager'
import { compareVersions, parseVersion } from './release-version.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const testVersion = process.argv[2] === '--lifecycle-test-version' ? process.argv[3] : undefined
const applyTestVersion = process.argv[2] === '--apply-test-version' ? process.argv[3] : undefined
const releaseBuild = process.argv.length === 3 && process.argv[2] === '--release'
const applyTestRun = process.env.HROMADAHR_APPLY_TEST_RUN
if (applyTestRun && (!applyTestVersion || !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,39}$/.test(applyTestRun))) {
  throw new Error('HROMADAHR_APPLY_TEST_RUN requires --apply-test-version and a short alphanumeric label.')
}
if (!releaseBuild && process.argv.length > 2 && (!(testVersion || applyTestVersion) || process.argv.length !== 4 ||
    !(applyTestVersion ? ['1.0.0', '1.0.1'] : ['0.9.9', '1.0.0', '1.0.1']).includes(testVersion || applyTestVersion))) {
  throw new Error('Use --lifecycle-test-version or --apply-test-version with an allowed test version.')
}
if (testVersion || applyTestVersion) pkg.version = testVersion || applyTestVersion
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Windows x64 is required.')
if (!parseVersion(pkg.version)) throw new Error('A SemVer release version without build metadata is required.')
const output = join(root, 'artifacts', releaseBuild ? 'release' : applyTestVersion ? 'update-apply-test' : testVersion ? 'lifecycle-test' : 'velopack',
  ...(applyTestRun ? [applyTestRun] : []), 'win-x64', pkg.version)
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
  if (testVersion || applyTestVersion) {
    await writeFile(join(stage, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
  }
  if (applyTestVersion) await writeFile(join(stage, 'dist-electron', 'electron', 'update-apply-test.json'), '{"testOnly":true}\n')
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
  // Seed vpk with the previous trusted full package to generate a delta.
  // The source directory is read only and is never published by this script.
  const previous = !testVersion && process.env.HROMADAHR_PREVIOUS_RELEASE_DIR
  if (previous) {
    const source = resolve(previous)
    const feed = JSON.parse(await readFile(join(source, 'releases.win-x64.json'), 'utf8'))
    const candidates = feed.Assets.filter(a => a.PackageId === 'local.hromadahr' && a.Type === 'Full' &&
      /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(a.Version))
    const base = candidates.sort((a, b) => compareVersions(b.Version, a.Version))[0]
    if (!base || compareVersions(base.Version, pkg.version) >= 0 ||
        base.FileName !== `local.hromadahr-${base.Version}-win-x64-full.nupkg` ||
        !/^[a-fA-F0-9]{64}$/.test(base.SHA256)) throw new Error('Invalid previous stable release.')
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(join(source, base.FileName))) hash.update(chunk)
    if (hash.digest('hex') !== base.SHA256.toLowerCase()) throw new Error('Previous package SHA-256 mismatch.')
    await mkdir(releases, { recursive: true })
    await cp(join(source, base.FileName), join(releases, base.FileName))
    await cp(join(source, 'releases.win-x64.json'), join(releases, 'releases.win-x64.json'))
    await cp(join(source, 'RELEASES-win-x64'), join(releases, 'RELEASES-win-x64'))
  }
  execFileSync('dotnet', [
    'tool', 'run', 'vpk', '--', 'pack', '--packId', 'local.hromadahr', '--packTitle', 'HromadaHR',
    '--packVersion', pkg.version, '--packDir', app, '--mainExe', 'HromadaHR.exe',
    '--runtime', 'win-x64', '--channel', 'win-x64', '--outputDir', releases,
    '--icon', join(root, 'assets', 'hromadahr.ico'),
    '--splashImage', join(root, 'assets', 'installer-splash.png'), '--splashProgressColor', '#6F5AA5',
    '--shortcuts', 'Desktop,StartMenuRoot', '--noPortable', '--skip-updates',
  ], { cwd: root, stdio: 'inherit' })
  const setup = `HromadaHR-${pkg.version}-win-x64-Setup.exe`
  const generatedSetup = join(releases, 'local.hromadahr-win-x64-Setup.exe')
  await rename(generatedSetup, join(releases, setup))
  const manifestPath = join(releases, 'assets.win-x64.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const installerAssets = manifest.filter(asset => asset.Type === 'Installer')
  if (installerAssets.length !== 1 || installerAssets[0].RelativeFileName !== 'local.hromadahr-win-x64-Setup.exe') {
    throw new Error('Velopack installer manifest does not contain the expected generated Setup.exe.')
  }
  installerAssets[0].RelativeFileName = setup
  await writeFile(manifestPath, JSON.stringify(manifest))
  const files = await readdir(releases)
  if (!files.includes(setup) ||
      !files.includes(`local.hromadahr-${pkg.version}-win-x64-full.nupkg`)) {
    throw new Error('Expected installer or full package is missing.')
  }
  await mkdir(resolve(output, '..'), { recursive: true })
  if (previous) {
    if (!files.includes(`local.hromadahr-${pkg.version}-win-x64-delta.nupkg`)) throw new Error('Expected delta was not generated.')
    await mkdir(output)
    for (const name of files) {
      if ([setup, 'releases.win-x64.json', 'assets.win-x64.json', 'RELEASES-win-x64',
        `local.hromadahr-${pkg.version}-win-x64-full.nupkg`, `local.hromadahr-${pkg.version}-win-x64-delta.nupkg`].includes(name)) {
        await cp(join(releases, name), join(output, name), { force: false, errorOnExist: true })
      }
    }
  } else await cp(releases, output, { recursive: true, force: false, errorOnExist: true })
  if (testVersion || applyTestVersion) await writeFile(join(output, 'TEST-ONLY.txt'), 'Synthetic test package. Use a separate Windows account. Do not distribute.\n')
  console.log(`Windows installer: ${join(output, setup)}`)
} finally {
  await rm(lab, { recursive: true, force: true })
}
