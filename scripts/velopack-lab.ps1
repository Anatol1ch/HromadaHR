param(
  [Parameter(Mandatory)][string]$LabRoot,
  [Parameter(Mandatory)][string]$Vpk
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$lab = [IO.Path]::GetFullPath($LabRoot)
$vpkPath = (Resolve-Path $Vpk).Path
if ($lab.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or
    $lab.Equals($repo, [StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $lab)) {
  throw 'LabRoot must be a new directory outside the repository.'
}
if (-not [Environment]::Is64BitProcess -or -not $IsWindows) { throw 'Windows x64 PowerShell is required.' }
New-Item -ItemType Directory -Path $lab | Out-Null
$stage = Join-Path $lab 'stage'
$tools = Join-Path $lab 'tooling'
$out = Join-Path $lab 'releases'
New-Item -ItemType Directory -Path $stage,$tools | Out-Null
function Write-LabFile([string]$Path, [string]$Content) {
  [IO.File]::WriteAllText($Path, $Content)
}
function Assert-LabCommand {
  if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" }
}
function Measure-LabCommand([scriptblock]$Command) {
  $watch = [Diagnostics.Stopwatch]::StartNew()
  & $Command | Out-Host
  Assert-LabCommand
  $watch.Stop()
  return $watch.Elapsed.TotalSeconds
}
Push-Location $repo
try {
  $buildSeconds = Measure-LabCommand { pnpm build }
  Copy-Item dist,dist-electron -Destination $stage -Recurse
  $package = Get-Content package.json -Raw | ConvertFrom-Json -AsHashtable
  $deps = $package.dependencies
  $deps['velopack'] = '1.2.161'
  $manifest = @{ name='hromada-hr-lab'; version='1.0.0'; type='module'; main='velopack-entry.cjs'; dependencies=$deps }
  Write-LabFile (Join-Path $stage 'package.json') ($manifest | ConvertTo-Json -Depth 10)
  Copy-Item pnpm-workspace.yaml $stage
  Add-Content (Join-Path $stage 'pnpm-workspace.yaml') '  velopack: false'
  Write-LabFile (Join-Path $stage 'velopack-entry.cjs') @'
const { VelopackApp } = require('velopack');
VelopackApp.build().run();
import('./dist-electron/electron/main.js');
'@
  Push-Location $stage
  try { pnpm install --prod --no-frozen-lockfile --node-linker=hoisted --ignore-scripts; Assert-LabCommand }
  finally { Pop-Location }
  Write-LabFile (Join-Path $tools 'package.json') '{"name":"hr-lab-tools","private":true,"type":"module"}'
  Push-Location $tools
  try { pnpm add --save-exact @electron/packager@20.3.1; Assert-LabCommand }
  finally { Pop-Location }
  Write-LabFile (Join-Path $tools 'pack.mjs') @'
import { packager } from '@electron/packager';
import { join } from 'node:path';
const lab = process.env.HR_LAB_ROOT;
await packager({dir:join(lab,'stage'),out:join(lab,'packed'),name:'HromadaHR',
  executableName:'HromadaHR',platform:'win32',arch:'x64',electronVersion:'44.7.1',
  asar:false,prune:false,overwrite:false});
'@
  $env:HR_LAB_ROOT = $lab
  $electronSeconds = Measure-LabCommand { node (Join-Path $tools 'pack.mjs') }
  $app = Join-Path $lab 'packed\HromadaHR-win32-x64'
  $assets = Join-Path $app 'resources\assets'
  New-Item -ItemType Directory -Path $assets | Out-Null
  Copy-Item assets\hromadahr.ico,assets\hromadahr.png,assets\hromadahr.svg $assets
  Write-LabFile (Join-Path $lab 'native-smoke.cjs') @'
const {createRequire}=require('node:module');
const {join}=require('node:path');
const req=createRequire(join(process.env.HR_LAB_ROOT,'packed','HromadaHR-win32-x64','resources','app','package.json'));
const db=new (req('better-sqlite3'))(join(process.env.HR_LAB_ROOT,'synthetic.db'));
db.pragma('journal_mode=WAL');
db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value TEXT)');
db.prepare('INSERT INTO sample VALUES (1, ?)').run('synthetic');
if(db.pragma('integrity_check',{simple:true})!=='ok' || db.prepare('SELECT value FROM sample').get().value!=='synthetic') throw Error('SQLite smoke failed');
db.close();
req('koffi').load('kernel32.dll').func('uint32_t GetCurrentProcessId(void)')();
if(typeof req('velopack').VelopackApp.build!=='function') throw Error('Velopack SDK missing');
console.log('SQLITE_WAL_OK KOFFI_OK VELOPACK_SDK_OK');
'@
  $env:ELECTRON_RUN_AS_NODE = '1'
  try {
    $smoke = Start-Process (Join-Path $app 'HromadaHR.exe') -ArgumentList ('"' + (Join-Path $lab 'native-smoke.cjs') + '"') -Wait -PassThru -NoNewWindow
    if ($smoke.ExitCode -ne 0) { throw 'Native smoke failed.' }
  } finally { Remove-Item Env:ELECTRON_RUN_AS_NODE }
  $icon = (Resolve-Path assets\hromadahr.ico).Path
  $common = @('pack','--packId','local.hromadahr','--packTitle','HromadaHR','--packDir',$app,
    '--mainExe','HromadaHR.exe','--icon',$icon,'--outputDir',$out,'--channel','win-x64','--runtime','win-x64','--skip-updates')
  $firstSeconds = Measure-LabCommand { & $vpkPath @common --packVersion 1.0.0 }
  $manifestPath = Join-Path $app 'resources\app\package.json'
  $json = Get-Content $manifestPath -Raw | ConvertFrom-Json
  $json.version = '1.0.1'
  Write-LabFile $manifestPath ($json | ConvertTo-Json -Depth 10)
  Write-LabFile (Join-Path $app 'resources\app\lab-change.txt') 'Synthetic controlled change 1.0.1'
  $secondSeconds = Measure-LabCommand { & $vpkPath @common --packVersion 1.0.1 }
  $base = Join-Path $out 'local.hromadahr-1.0.0-win-x64-full.nupkg'
  $delta = Join-Path $out 'local.hromadahr-1.0.1-win-x64-delta.nupkg'
  $full = Join-Path $out 'local.hromadahr-1.0.1-win-x64-full.nupkg'
  $setup = Join-Path $out 'local.hromadahr-win-x64-Setup.exe'
  $patched = Join-Path $lab 'reconstructed.nupkg'
  $patchSeconds = Measure-LabCommand { & $vpkPath delta patch --base $base --patch $delta --output $patched }
  $hash = (Get-FileHash $full -Algorithm SHA256).Hash
  if ((Get-FileHash $patched -Algorithm SHA256).Hash -ne $hash) { throw 'Reconstructed package differs.' }
  $report = @{buildSeconds=$buildSeconds; electronSeconds=$electronSeconds; pack100Seconds=$firstSeconds;
    pack101Seconds=$secondSeconds; patchSeconds=$patchSeconds; setupBytes=(Get-Item $setup).Length;
    fullBytes=(Get-Item $full).Length; deltaBytes=(Get-Item $delta).Length; reconstructedSha256=$hash}
  Write-LabFile (Join-Path $lab 'measurements.json') ($report | ConvertTo-Json)
  $report
} finally {
  Remove-Item Env:HR_LAB_ROOT -ErrorAction SilentlyContinue
  Pop-Location
}
