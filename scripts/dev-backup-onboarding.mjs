import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join } from 'node:path'

if (process.platform !== 'win32') throw new Error('The isolated onboarding profile is for Windows development only.')
const localAppData = process.env.LOCALAPPDATA
const appData = process.env.APPDATA
if (!localAppData || !appData) throw new Error('LOCALAPPDATA and APPDATA are required.')

const fresh = process.argv.includes('--fresh')
const profileRoot = join(localAppData, 'HromadaHR-backup-onboarding')
const currentProfileFile = join(profileRoot, 'current-profile.txt')
mkdirSync(profileRoot, { recursive: true })

function createProfileId() { return `run-${randomUUID().replaceAll('-', '')}` }
function writeCurrentProfile(profileId) {
  const temporary = `${currentProfileFile}.${randomUUID()}.tmp`
  writeFileSync(temporary, `${profileId}\n`, { flag: 'wx' })
  renameSync(temporary, currentProfileFile)
}

let profileId
if (fresh) {
  do { profileId = createProfileId() } while (
    existsSync(join(profileRoot, 'profiles', profileId)) ||
    existsSync(join(appData, 'HromadaHR-backup-onboarding', 'profiles', profileId))
  )
  writeCurrentProfile(profileId)
} else {
  try { profileId = readFileSync(currentProfileFile, 'utf8').trim() } catch { profileId = '' }
  if (!/^run-[a-f0-9]{32}$/.test(profileId)) {
    profileId = createProfileId()
    writeCurrentProfile(profileId)
  }
}

const localProfile = join(profileRoot, 'profiles', profileId)
const roamingProfile = join(appData, 'HromadaHR-backup-onboarding', 'profiles', profileId)
for (const path of [localProfile, join(localProfile, 'data'), join(localProfile, 'backups', 'primary'), join(localProfile, 'backups', 'reserve'), roamingProfile]) {
  mkdirSync(path, { recursive: true })
}

console.log(`HromadaHR backup onboarding profile: ${profileId}`)
console.log(`SQLite and backup folders: ${localProfile}`)
console.log(`Electron settings and logs: ${roamingProfile}`)
console.log(`Choose these parents in the app: ${join(localProfile, 'backups', 'primary')} and ${join(localProfile, 'backups', 'reserve')}`)

const child = spawn('pnpm', ['run', 'dev'], {
  cwd: process.cwd(),
  env: { ...process.env, HROMADAHR_BACKUP_ONBOARDING_PROFILE: profileId },
  stdio: 'inherit',
  shell: true,
})
child.on('error', error => { console.error(error); process.exitCode = 1 })
child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0) })
