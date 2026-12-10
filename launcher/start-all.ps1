<#
  Starts the Automation Hub together with the HOME Rent Limit and RD Income Limit tools.

    launcher\start-all.bat              (or:  npm run start:all)

  What it starts (all hidden background processes, logs in launcher\logs):
    Hub                 ng serve                      http://localhost:4500
    HOME web + API      ng serve  /  uvicorn          :4501 / :8101
    RD   web + API      ng serve  /  uvicorn          :4502 / :8102

  The two tool projects are NOT modified. Their own scripts and proxy files are not used (they all want
  ports 4200/8000, which would collide). Instead each tool's installed Angular CLI / virtual environment is run
  from here with different ports, and a generated proxy file (launcher\.generated) points /api at the right API.

  Options:  -NoBrowser   do not open the hub in the browser
            -HubOnly     start only the hub
#>
param(
  [switch]$NoBrowser,
  [switch]$HubOnly
)

$ErrorActionPreference = 'Stop'
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$hubDir = Split-Path -Parent $here
$cfg    = Get-Content (Join-Path $here 'tools.launcher.json') -Raw | ConvertFrom-Json
$logDir = Join-Path $here 'logs'
$genDir = Join-Path $here '.generated'
New-Item -ItemType Directory -Force -Path $logDir, $genDir | Out-Null

# Keep the tool folders clean: no analytics prompt, no .pyc files, no auto-opened browser tabs.
$env:NG_CLI_ANALYTICS        = 'false'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:BROWSER                 = 'none'

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw 'Node.js was not found on PATH. Install Node.js LTS and try again.' }

$script:started = @()

function Resolve-ToolRoot([string]$Path) {
  if ([string]::IsNullOrWhiteSpace($Path)) { return $Path }
  if ([IO.Path]::IsPathRooted($Path)) { return $Path }
  return (Join-Path $hubDir $Path)
}

function Test-PortListening([int]$Port) {
  $null -ne (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Start-Hidden([string]$Name, [string]$File, [string[]]$Arguments, [string]$WorkDir) {
  $p = Start-Process -FilePath $File -ArgumentList $Arguments -WorkingDirectory $WorkDir -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDir "$Name.out.log") `
        -RedirectStandardError  (Join-Path $logDir "$Name.err.log") -PassThru
  $script:started += [pscustomobject]@{ name = $Name; pid = $p.Id }
}

function Wait-Port([string]$Label, [int]$Port, [int]$TimeoutSec = 240) {
  $until = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $until) {
    if (Test-PortListening $Port) { Write-Host ("  [ready]   {0,-26} port {1}" -f $Label, $Port) -ForegroundColor Green; return $true }
    Start-Sleep -Milliseconds 700
  }
  Write-Host ("  [TIMEOUT] {0,-26} port {1}  (see launcher\logs)" -f $Label, $Port) -ForegroundColor Red
  return $false
}

$waits = @()
function Ensure-Service([string]$Label, [int]$Port, [scriptblock]$Start) {
  if (Test-PortListening $Port) { Write-Host ("  [running] {0,-26} port {1} (already in use, left as is)" -f $Label, $Port) -ForegroundColor Yellow; return }
  & $Start
  $script:waits += , @($Label, $Port)
}

Write-Host "`nAutomation Hub launcher" -ForegroundColor Cyan

# ---- Hub -------------------------------------------------------------------------------------------------------
$hubNg = Join-Path $hubDir 'node_modules\@angular\cli\bin\ng.js'
if (-not (Test-Path $hubNg)) { throw "Hub dependencies are missing. Run 'npm install' in $hubDir first." }
Ensure-Service 'Automation Hub' $cfg.hub.port {
  Start-Hidden 'hub' $node @("`"$hubNg`"", 'serve', '--port', $cfg.hub.port) $hubDir
}

# ---- Tools -----------------------------------------------------------------------------------------------------
if (-not $HubOnly) {
  foreach ($t in $cfg.tools) {
    # Folder of the tool: an explicit "root", or toolsRoot\folder. "frontendDir" is where its Angular app lives
    # (default "frontend"; use "." for a tool that is only an Angular app). "backendPort" is optional: tools
    # without a Python API (like the ETL Generation Tool, which runs fully in the browser) just omit it.
    $root       = if ($t.root) { Resolve-ToolRoot $t.root } else { Join-Path (Resolve-ToolRoot $cfg.toolsRoot) $t.folder }
    $frontDir   = if ($t.frontendDir) { $t.frontendDir } else { 'frontend' }
    $front      = Join-Path $root $frontDir
    $hasBackend = [bool]$t.backendPort
    $backend    = Join-Path $root 'backend'
    $py         = Join-Path $backend '.venv\Scripts\python.exe'
    $ng         = Join-Path $front 'node_modules\@angular\cli\bin\ng.js'

    $problems = @()
    if (-not (Test-Path $root)) { $problems += "folder not found: $root" }
    elseif ($hasBackend -and -not (Test-Path $py)) { $problems += "Python environment missing ($py) - run its scripts\setup.bat once" }
    elseif (-not (Test-Path $ng)) { $problems += "node_modules missing in $front - run 'npm install' there once" }
    if ($problems) { Write-Host ("  [SKIPPED] {0}: {1}" -f $t.name, ($problems -join '; ')) -ForegroundColor Red; continue }

    $id = $t.id; $bp = $t.backendPort; $fp = $t.frontendPort
    $serveArgs = @("`"$ng`"", 'serve', '--port', $fp)

    if ($hasBackend) {
      # Proxy: /api of this tool's web app -> this tool's own API port (generated, so ports live in one file only).
      $proxy = Join-Path $genDir "proxy.$($t.id).json"
      $json = @{ '/api' = @{ target = "http://127.0.0.1:$bp"; secure = $false; changeOrigin = $true } } | ConvertTo-Json -Depth 5
      [IO.File]::WriteAllText($proxy, $json, (New-Object Text.UTF8Encoding $false))
      $serveArgs += @('--proxy-config', "`"$proxy`"")

      Ensure-Service "$($t.name) API" $bp {
        $env:PYTHONPATH = $backend   # same as the tool's own run_api.bat
        Start-Hidden "$id-api" $py @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', $bp) $backend
      }
    }
    Ensure-Service "$($t.name) web" $fp {
      Start-Hidden "$id-web" $node $serveArgs $front
    }
  }
}

# Remember what we started so stop-all.ps1 can end exactly these processes.
$pidFile = Join-Path $here '.pids.json'
$previous = @(); if (Test-Path $pidFile) { $previous = @(Get-Content $pidFile -Raw | ConvertFrom-Json | ForEach-Object { $_ }) }
$all = @($previous) + @($script:started)
ConvertTo-Json -InputObject @($all) | Set-Content -Path $pidFile -Encoding UTF8

Write-Host "`nWaiting for services (the first Angular build can take a minute)..." -ForegroundColor Cyan
$allOk = $true
foreach ($w in $waits) { if (-not (Wait-Port $w[0] $w[1])) { $allOk = $false } }

Write-Host ''
Write-Host "  Automation Hub   http://localhost:$($cfg.hub.port)/" -ForegroundColor Cyan
foreach ($t in $cfg.tools) {
  $api = if ($t.backendPort) { "   (API :$($t.backendPort))" } else { '' }
  Write-Host ("  {0,-22} http://localhost:{1}/{2}" -f $t.name, $t.frontendPort, $api)
}
Write-Host "`nStop everything with launcher\stop-all.bat`n"

if ($allOk -and -not $NoBrowser) { Start-Process "http://localhost:$($cfg.hub.port)/" }
