param(
  [Parameter(Mandatory)][ValidateSet('Install','Uninstall')][string]$Action,
  [string]$SetupPath,
  [string]$Sha256,
  [string]$ExpectedVersion,
  [switch]$Launch
)

# A preflight launcher only. Velopack performs all installation/removal.
# Use in the same Windows account and session as HromadaHR.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or -not [Environment]::Is64BitProcess) { throw 'Windows x64 PowerShell 7 is required.' }
if ($Action -eq 'Uninstall' -and $Launch) { throw 'Launch is available only for installation.' }
$root = Join-Path $env:LOCALAPPDATA 'local.hromadahr'
$manifest = Join-Path $root 'current\sq.version'
$update = Join-Path $root 'Update.exe'
$stub = Join-Path $root 'HromadaHR.exe'

function Read-InstalledVersion {
  if (-not (Test-Path -LiteralPath $root)) { return $null }
  if (-not (Test-Path -LiteralPath $manifest -PathType Leaf)) { throw 'Unrecognized or incomplete installation.' }
  $settings = [Xml.XmlReaderSettings]::new()
  $settings.DtdProcessing = [Xml.DtdProcessing]::Prohibit
  $settings.XmlResolver = $null
  $reader = [Xml.XmlReader]::Create($manifest, $settings)
  try {
    $document = [Xml.XmlDocument]::new()
    $document.XmlResolver = $null
    $document.Load($reader)
    $ns = [Xml.XmlNamespaceManager]::new($document.NameTable)
    $ns.AddNamespace('n', 'http://schemas.microsoft.com/packaging/2010/07/nuspec.xsd')
    $id = $document.SelectSingleNode('/n:package/n:metadata/n:id', $ns).InnerText
    $version = $document.SelectSingleNode('/n:package/n:metadata/n:version', $ns).InnerText
    if ($id -ne 'local.hromadahr' -or $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unexpected installation identity or version.' }
    return [version]$version
  } finally { $reader.Dispose() }
}

function Assert-InstallRootContainsNoData {
  if (-not (Test-Path -LiteralPath $root -PathType Container)) { return }
  if ((Get-Item -LiteralPath $root -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'Installation root is a reparse point. Inspect it before continuing.'
  }
  $pending = [Collections.Generic.Stack[string]]::new()
  $pending.Push($root)
  while ($pending.Count) {
    foreach ($item in Get-ChildItem -LiteralPath $pending.Pop() -Force) {
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point in installation refused: $($item.FullName)" }
      if ($item.Name -eq '_HromadaHR-Metadata' -or $item.Name -match '\.db(?:-wal|-shm|-journal)?$') {
        throw "Possible personnel data in installation directory. Move it outside the installation before continuing: $($item.FullName)"
      }
      if ($item.PSIsContainer) { $pending.Push($item.FullName) }
    }
  }
}

$mutex = [Threading.Mutex]::new($false, 'Local\HromadaHR.InstallLifecycle.v1')
$owned = $false
$launchAfter = $false
try {
  try { $owned = $mutex.WaitOne(0) }
  catch [Threading.AbandonedMutexException] { $owned = $true }
  if (-not $owned) { throw 'HromadaHR або інша операція встановлення активна. Штатно закрийте програму й повторіть.' }
  # Older versions do not own the mutex. Refuse even if their process is outside the expected root.
  if (Get-Process -Name HromadaHR -ErrorAction SilentlyContinue) {
    throw 'Знайдено запущений HromadaHR. Закрийте його штатно й повторіть.'
  }
  $installed = Read-InstalledVersion
  Assert-InstallRootContainsNoData
  if ($Action -eq 'Install') {
    if ($ExpectedVersion -notmatch '^\d+\.\d+\.\d+$' -or $Sha256 -notmatch '^[a-fA-F0-9]{64}$') {
      throw 'Specify a stable ExpectedVersion and the trusted SHA-256 of Setup.'
    }
    $setup = (Resolve-Path -LiteralPath $SetupPath).Path
    if ([IO.Path]::GetFileName($setup) -ne 'local.hromadahr-win-x64-Setup.exe' -or
        (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $Sha256) { throw 'Setup identity or SHA-256 mismatch.' }
    if ($installed -and [version]$ExpectedVersion -lt $installed) { throw 'Downgrade refused. Preserve the newer installation.' }
    # Silent mode suppresses Velopack's automatic launch while we own the mutex.
    $result = Start-Process -FilePath $setup -ArgumentList '--silent' -Wait -PassThru
    if ($result.ExitCode -ne 0 -or (Read-InstalledVersion) -ne [version]$ExpectedVersion) {
      throw "Setup did not confirm the expected version (exit $($result.ExitCode))."
    }
    $launchAfter = $Launch
  } else {
    if (-not $installed -or -not (Test-Path -LiteralPath $update -PathType Leaf)) { throw 'No recognized Velopack installation.' }
    $result = Start-Process -FilePath $update -ArgumentList 'uninstall' -Wait -PassThru
    $registry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.hromadahr'
    if ($result.ExitCode -ne 0 -or (Test-Path -LiteralPath $registry) -or
        (Test-Path -LiteralPath (Join-Path $root 'current\HromadaHR.exe'))) {
      throw "Velopack uninstall needs inspection (exit $($result.ExitCode))."
    }
  }
} finally {
  if ($owned) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
if ($launchAfter) { Start-Process -FilePath $stub }
