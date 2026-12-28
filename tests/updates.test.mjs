import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { UpdateService, InvalidUpdateConfirmation, UpdateOffline, validUpdate, compareStable } from '../dist-electron/electron/updates/service.js'
import { confirmEmptyGitHubCheck, createProductionUpdates } from '../dist-electron/electron/updates/velopack.js'
import { finalizeUpdate } from '../dist-electron/electron/updates/finalize.js'
import { createApplyJournal } from '../dist-electron/electron/updates/journal.js'
import { assertReleaseAdvance, compareVersions, parseVersion } from '../scripts/release-version.mjs'

test('updates require a newer stable verified package and a current confirmation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hr-update-test-'))
  const bytes = Buffer.from('synthetic package')
  const asset = { PackageId: 'local.hromadahr', Version: '1.0.1', Type: 'Full',
    FileName: 'local.hromadahr-1.0.1-win-x64-full.nupkg', Size: bytes.length,
    SHA256: createHash('sha256').update(bytes).digest('hex'), SHA1: '', NotesHtml: '', NotesMarkdown: '' }
  const info = { TargetFullRelease: asset, DeltasToTarget: [], IsDowngrade: false }
  let checks = 0, downloads = 0, offline = false, failDownload = true, savedAt = null, launches = 0, prepared = null
  const store = { read: () => prepared, write: (info, digest) => { prepared = { info, digest } }, clear: () => { prepared = null } }
  const changes = []
  asset.NotesMarkdown = '## Зміни\n- Виправлення'
  const service = new UpdateService('1.0.0', {
    check: async () => { checks++; if (offline) throw Error('offline'); return info },
    download: async () => {
      downloads++
      if (failDownload) throw new UpdateOffline()
      await writeFile(join(dir, asset.FileName), bytes)
    },
    apply: () => { launches++ },
  }, dir, null, time => { savedAt = time }, store)
  const unsubscribe = service.onChanged(status => changes.push(status))
  try {
    const releases = [{ tag_name: 'v1.0.0', draft: false, prerelease: false }, { tag_name: 'v1.1.0-rc.1', draft: false, prerelease: true }]
    assert.throws(() => assertReleaseAdvance('1.0.0', releases), /already exists/)
    assert.throws(() => assertReleaseAdvance('0.9.9', releases), /newer/)
    assert.throws(() => assertReleaseAdvance('1.1.0-rc.0', releases), /stable/)
    assert.doesNotThrow(() => assertReleaseAdvance('1.1.0', releases))
    assert.equal(compareVersions('1.1.0-rc.2', '1.1.0-rc.10'), -1)
    assert.equal(parseVersion('1.0.0-01'), null)
    assert.equal(createProductionUpdates('1.0.0', false, dir, () => true, undefined, true).getStatus().reason, 'development')
    assert.equal(createProductionUpdates('1.0.0', false, dir).getStatus().reason, 'unpackaged')
    for (const reason of ['development', 'unpackaged', 'not-velopack-installation', 'unsupported-platform', 'initialization-failed']) {
      assert.deepEqual(new UpdateService('1.0.0', undefined, undefined, null, () => {}, undefined, reason).getStatus(),
        { state: 'unavailable', currentVersion: '1.0.0', lastCheckedAt: null, reason })
    }
    assert.equal(compareStable('1.0.0-beta', '1.0.0'), null)
    assert.equal(validUpdate(info, '1.0.1'), false)
    assert.equal(validUpdate({ ...info, IsDowngrade: true }, '1.0.0'), false)
    const setupBase = { ...asset, Version: '1.0.0', Type: 'Full', FileName: 'local.hromadahr-1.0.0-full.nupkg', SHA256: '' }
    const deltaBase = { ...asset, Version: '1.0.1', Type: 'Full', FileName: 'local.hromadahr-1.0.1-win-x64-full.nupkg',
      Size: 180862827, SHA256: '' }
    const firstDelta = { ...asset, Type: 'Delta', FileName: 'local.hromadahr-1.0.1-win-x64-delta.nupkg' }
    const setupInstalledUpdate = { ...info, DeltasToTarget: [firstDelta], BaseRelease: setupBase }
    assert.equal(validUpdate(setupInstalledUpdate, '1.0.0'), true)
    const secondFull = { ...asset, Version: '1.0.2', FileName: 'local.hromadahr-1.0.2-win-x64-full.nupkg',
      SHA256: 'a'.repeat(64), Size: 180876525 }
    const secondDelta = { ...secondFull, Type: 'Delta', FileName: 'local.hromadahr-1.0.2-win-x64-delta.nupkg',
      SHA256: 'b'.repeat(64), Size: 2762068 }
    const deltaInstalledUpdate = { TargetFullRelease: secondFull, BaseRelease: deltaBase, DeltasToTarget: [secondDelta], IsDowngrade: false }
    assert.equal(validUpdate(deltaInstalledUpdate, '1.0.1'), true)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, BaseRelease: { ...deltaBase, FileName: 'local.hromadahr-1.0.1-beta-full.nupkg' } }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, BaseRelease: { ...deltaBase, PackageId: 'other.app' } }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, BaseRelease: { ...deltaBase, Version: '1.0.0' } }, '1.0.1'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, FileName: '../evil' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, SHA256: '' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, FileName: 'local.hromadahr-1.0.1-other-full.nupkg' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, PackageId: 'other.app' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, Type: 'Delta' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, Size: 0 } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, SHA256: '' }] }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, PackageId: 'other.app' }] }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, FileName: 'local.hromadahr-1.0.2-other-delta.nupkg' }] }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, Type: 'Full' }] }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, Size: 0 }] }, '1.0.1'), false)
    assert.equal(validUpdate({ ...deltaInstalledUpdate, DeltasToTarget: [{ ...secondDelta, Version: '1.0.1' }] }, '1.0.1'), false)
    const [a, b] = await Promise.all([service.check(), service.check()])
    assert.equal(checks, 1)
    assert.equal(a.lastCheckedAt, savedAt)
    assert.ok(!Number.isNaN(Date.parse(savedAt)))
    assert.equal(a.confirmationId, b.confirmationId)
    assert.equal(a.notes, asset.NotesMarkdown)
    await assert.rejects(service.download('invalid'), InvalidUpdateConfirmation)
    assert.equal(downloads, 0)
    const failed = await service.download(a.confirmationId)
    assert.equal(failed.state, 'download-error')
    assert.equal(failed.offline, true)
    assert.equal(failed.confirmationId, a.confirmationId)
    failDownload = false
    const [first, second] = await Promise.all([service.download(a.confirmationId), service.download(a.confirmationId)])
    assert.equal(first.state, 'ready')
    assert.deepEqual(first, second)
    assert.equal(downloads, 2)
    assert.ok(changes.some(status => status.state === 'downloading'))
    assert.ok(changes.some(status => status.state === 'download-error'))
    assert.equal((await service.check()).state, 'ready')
    await assert.rejects(service.prepareApply('invalid'), InvalidUpdateConfirmation)
    const plan = await service.prepareApply(first.applyId)
    await assert.rejects(service.prepareApply(first.applyId), InvalidUpdateConfirmation)
    assert.equal(launches, 0)
    await plan.verify()
    service.cancelApply()
    const restored = new UpdateService('1.0.0', { check: async () => info, download: async () => {}, apply: () => { launches++ } }, dir, null, () => {}, store)
    await restored.restorePrepared()
    assert.equal(restored.getStatus().state, 'ready')
    const restoredPlan = await restored.prepareApply(restored.getStatus().applyId)
    const order = []
    const actions = { backup: async () => { order.push('backup'); return { lastBackup: { result: 'success' } } },
      verify: async () => { await restoredPlan.verify(); order.push('verify') }, close: () => order.push('close'),
      record: () => order.push('record'), launch: () => { order.push('launch'); restoredPlan.launch() } }
    await assert.rejects(finalizeUpdate({ ...actions, backup: async () => ({ lastBackup: { result: 'partial' } }) }))
    assert.deepEqual(order, [])
    await finalizeUpdate(actions)
    assert.deepEqual(order, ['backup', 'verify', 'close', 'record', 'launch'])
    assert.equal(launches, 1)
    const journal = createApplyJournal(dir)
    journal.write('1.0.1')
    assert.equal(journal.inspect('1.0.0', false), 'interrupted')
    assert.equal(journal.inspect('1.0.1', false), 'restart-unconfirmed')
    assert.equal(journal.inspect('1.0.1', true), 'completed')
    journal.clear()
    await writeFile(join(dir, asset.FileName), Buffer.from('tampered'))
    await assert.rejects(restoredPlan.verify(), InvalidUpdateConfirmation)
    const damaged = new UpdateService('1.0.0', { check: async () => info, download: async () => {} }, dir, null, () => {}, store)
    await damaged.restorePrepared()
    assert.equal(damaged.getStatus().state, 'idle')
    assert.equal(prepared, null)
    unsubscribe()
    offline = true
    const offlineService = new UpdateService('1.0.0', { check: async () => { throw new UpdateOffline() }, download: async () => {} }, dir)
    assert.equal((await offlineService.check()).code, 'OFFLINE')
    await assert.rejects(service.download(a.confirmationId), InvalidUpdateConfirmation)
    await assert.rejects(confirmEmptyGitHubCheck(async () => new Response('', { status: 404 })))
  } finally { await rm(dir, { recursive: true, force: true }) }
})
