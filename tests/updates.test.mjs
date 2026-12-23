import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { UpdateService, InvalidUpdateConfirmation, UpdateOffline, validUpdate, compareStable } from '../dist-electron/electron/updates/service.js'
import { confirmEmptyGitHubCheck } from '../dist-electron/electron/updates/velopack.js'

test('updates require a newer stable verified package and a current confirmation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hr-update-test-'))
  const bytes = Buffer.from('synthetic package')
  const asset = { PackageId: 'local.hromadahr', Version: '1.0.1', Type: 'Full',
    FileName: 'local.hromadahr-1.0.1-win-x64-full.nupkg', Size: bytes.length,
    SHA256: createHash('sha256').update(bytes).digest('hex'), SHA1: '', NotesHtml: '', NotesMarkdown: '' }
  const info = { TargetFullRelease: asset, DeltasToTarget: [], IsDowngrade: false }
  let checks = 0, downloads = 0, offline = false, failDownload = true, savedAt = null
  const changes = []
  asset.NotesMarkdown = '## Зміни\n- Виправлення'
  const service = new UpdateService('1.0.0', {
    check: async () => { checks++; if (offline) throw Error('offline'); return info },
    download: async (_, progress) => {
      downloads++; progress(42)
      if (failDownload) throw new UpdateOffline()
      await writeFile(join(dir, asset.FileName), bytes)
    },
  }, dir, null, time => { savedAt = time })
  const unsubscribe = service.onChanged(status => changes.push(status))
  try {
    assert.equal(compareStable('1.0.0-beta', '1.0.0'), null)
    assert.equal(validUpdate(info, '1.0.1'), false)
    assert.equal(validUpdate({ ...info, IsDowngrade: true }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, FileName: '../evil' } }, '1.0.0'), false)
    assert.equal(validUpdate({ ...info, TargetFullRelease: { ...asset, SHA256: '' } }, '1.0.0'), false)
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
    assert.ok(changes.some(status => status.state === 'downloading' && status.progress === 42))
    assert.ok(changes.some(status => status.state === 'download-error'))
    assert.equal((await service.check()).state, 'ready')
    unsubscribe()
    offline = true
    const offlineService = new UpdateService('1.0.0', { check: async () => { throw new UpdateOffline() }, download: async () => {} }, dir)
    assert.equal((await offlineService.check()).code, 'OFFLINE')
    await assert.rejects(service.download(a.confirmationId), InvalidUpdateConfirmation)
    await assert.rejects(confirmEmptyGitHubCheck(async () => new Response('', { status: 404 })))
  } finally { await rm(dir, { recursive: true, force: true }) }
})
