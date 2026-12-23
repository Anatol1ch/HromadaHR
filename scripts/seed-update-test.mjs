import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { Storage } from '../dist-electron/electron/storage/index.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'

// Create only a new, repository-local synthetic fixture. Never touch a user profile.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'artifacts', 'update-apply-test', 'fixture')
const file = join(root, 'data', 'hromadahr.db')
if (existsSync(root)) throw new Error('Fixture already exists; preserve it or move it before creating another.')
mkdirSync(root, { recursive: true })
const storage = new Storage()
try {
  await storage.initializeSafely(() => file)
  if (storage.getStatus().state !== 'ready') throw new Error('Fixture initialization failed')
  const personnel = new PersonnelService(storage, () => false)
  const departmentId = personnel.createDepartment({ name: 'Синтетичний відділ' }).id
  const positionId = personnel.createPosition({ name: 'Тестова посада' }).id
  personnel.createEmployee({ lastName: 'Приклад', firstName: 'Тестовий', middleName: null, birthDate: null,
    employeeType: 'official', hireDate: '2020-01-01', positionStartedOn: null, positionCategory: null, departmentId, positionId })
  if (storage.getDatabase().pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Fixture integrity check failed')
} finally { storage.close() }
console.log(`Synthetic fixture: ${file}`)
