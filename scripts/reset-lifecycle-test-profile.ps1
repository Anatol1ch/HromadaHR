param(
  [Parameter(Mandatory)][ValidateSet('Initialize','Clean')][string]$Action,
  [Parameter(Mandatory)][string]$ExpectedUserSid
)

# Run only in a dedicated local Windows test account. Never cleans installation files.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or -not [Environment]::Is64BitProcess) { throw 'Windows x64 PowerShell 7 is required.' }
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if ($sid -ne $ExpectedUserSid) { throw 'The current account SID does not match the designated test account.' }
$local = [Environment]::GetFolderPath('LocalApplicationData')
$roaming = [Environment]::GetFolderPath('ApplicationData')
if ($local -ne $env:LOCALAPPDATA -or $roaming -ne $env:APPDATA -or -not $local -or -not $roaming) {
  throw 'Unexpected Windows profile paths.'
}
$data = Join-Path $local 'HromadaHR'
$settings = Join-Path $roaming 'HromadaHR'
$install = Join-Path $local 'local.hromadahr'
$lab = Join-Path $local 'HromadaHR-lifecycle-test'
$marker = Join-Path $lab 'test-account.json'
$backups = Join-Path $lab 'backups'

function Assert-NoReparse([string]$Path) {
  $current = [IO.Path]::GetFullPath($Path)
  while ($current) {
    if (Test-Path -LiteralPath $current) {
      $item = Get-Item -LiteralPath $current -Force
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point refused: $current" }
    }
    $current = [IO.Path]::GetDirectoryName($current)
  }
  if (Test-Path -LiteralPath $Path -PathType Container) {
    $pending = [Collections.Generic.Stack[string]]::new()
    $pending.Push($Path)
    while ($pending.Count) {
      foreach ($item in Get-ChildItem -LiteralPath $pending.Pop() -Force) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point refused: $($item.FullName)" }
        if ($item.PSIsContainer) { $pending.Push($item.FullName) }
      }
    }
  }
}

$mutex = [Threading.Mutex]::new($false, 'Local\HromadaHR.InstallLifecycle.v1')
$owned = $false
try {
  try { $owned = $mutex.WaitOne(0) }
  catch [Threading.AbandonedMutexException] { $owned = $true }
  if (-not $owned -or (Get-Process -Name HromadaHR -ErrorAction SilentlyContinue)) {
    throw 'Close HromadaHR normally before preparing or cleaning the test profile.'
  }
  if (Test-Path -LiteralPath $install) { throw 'Uninstall HromadaHR with Velopack first.' }
  if ($Action -eq 'Initialize') {
    foreach ($path in @($data, $settings, $lab)) {
      Assert-NoReparse $path
      if (Test-Path -LiteralPath $path) { throw "Existing profile path refused: $path" }
    }
    New-Item -ItemType Directory -Path $backups | Out-Null
    [IO.File]::WriteAllText($marker, (@{ sid=$sid; purpose='HromadaHR lifecycle synthetic test' } | ConvertTo-Json))
    Write-Output "Test account initialized. Use only $backups for synthetic backups."
  } else {
    Assert-NoReparse $lab
    if (-not (Test-Path -LiteralPath $marker -PathType Leaf)) { throw 'Test account marker is missing.' }
    $record = Get-Content -LiteralPath $marker -Raw | ConvertFrom-Json
    if ($record.sid -ne $sid -or $record.purpose -ne 'HromadaHR lifecycle synthetic test') { throw 'Test account marker mismatch.' }
    foreach ($path in @($data, $settings, $backups)) { Assert-NoReparse $path }
    $confirmation = Read-Host "Type CLEAN SYNTHETIC $sid to remove only $data, $settings and $backups"
    if ($confirmation -cne "CLEAN SYNTHETIC $sid") { throw 'Cleanup cancelled.' }
    foreach ($path in @($data, $settings, $backups)) {
      if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Recurse -Force }
    }
    New-Item -ItemType Directory -Path $backups | Out-Null
    Write-Output 'Synthetic test data removed. The test account marker is retained.'
  }
} finally {
  if ($owned) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
