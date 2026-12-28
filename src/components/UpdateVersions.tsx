import { ArrowRight } from 'lucide-react'

export default function UpdateVersions({ currentVersion, targetVersion }: { currentVersion: string; targetVersion?: string }) {
  if (!targetVersion) return <div className="update-version">HromadaHR <strong>{currentVersion}</strong></div>
  return <div className="update-versions">
    <div><span>Поточна версія</span><strong>{currentVersion}</strong></div>
    <ArrowRight size={19} aria-hidden="true"/>
    <div><span>Нова версія</span><strong>{targetVersion}</strong></div>
  </div>
}

export function UpdateVersionTransition({ currentVersion, targetVersion }: { currentVersion: string; targetVersion: string }) {
  return <div className="update-version-transition" role="group" aria-label={`Версія ${currentVersion} оновлюється до версії ${targetVersion}`}>
    <span>{currentVersion}</span><ArrowRight size={17} strokeWidth={1.8} aria-hidden="true"/><strong>{targetVersion}</strong>
  </div>
}
