<#
  Builds the Automation Hub and the Waitlist ETL Tool for IIS and puts everything in deploy\iis\publish:

    publish\hub\            -> the Automation Hub  (IIS site root)         + web.config (SPA fallback)
    publish\waitlist-etl\   -> the Waitlist ETL Tool (virtual application) + web.config

  The Waitlist ETL Tool project is only READ and built; its output goes into this folder, not into the tool.

    powershell -ExecutionPolicy Bypass -File deploy\iis\publish-iis.ps1
    options:  -WaitlistRoot <path to the WaitlistAngular project>   -SkipHub   -SkipWaitlist
#>
param(
  [string]$WaitlistRoot = 'C:\OneDrive\OneDrive - Yardi Systems, Inc\Implementation\WaitlistAngular\WaitlistAngular',
  [switch]$SkipHub,
  [switch]$SkipWaitlist
)

$ErrorActionPreference = 'Stop'
$here    = Split-Path -Parent $MyInvocation.MyCommand.Path
$hubDir  = Split-Path -Parent (Split-Path -Parent $here)
$build   = Join-Path $here '.build'
$publish = Join-Path $here 'publish'
$env:NG_CLI_ANALYTICS = 'false'
$env:NG_BUILD_CACHE   = 'false'      # keeps the tool project folder free of build-cache files

function Invoke-Ng([string]$ProjectDir, [string[]]$NgArgs) {
  $ng = Join-Path $ProjectDir 'node_modules\@angular\cli\bin\ng.js'
  if (-not (Test-Path $ng)) { throw "Dependencies are not installed in $ProjectDir. Run 'npm install' there first." }
  Push-Location $ProjectDir
  try {
    & node $ng @NgArgs
    if ($LASTEXITCODE -ne 0) { throw "ng build failed in $ProjectDir (exit code $LASTEXITCODE)" }
  } finally { Pop-Location }
}

function Publish-Folder([string]$From, [string]$To, [string]$WebConfig) {
  if (Test-Path $To) { Remove-Item -Recurse -Force $To }
  New-Item -ItemType Directory -Force -Path $To | Out-Null
  Copy-Item -Path (Join-Path $From '*') -Destination $To -Recurse -Force
  Copy-Item -LiteralPath $WebConfig -Destination (Join-Path $To 'web.config') -Force
}

New-Item -ItemType Directory -Force -Path $build, $publish | Out-Null

if (-not $SkipWaitlist) {
  Write-Host '== Building Waitlist ETL Tool (production) ==' -ForegroundColor Cyan
  if (-not (Test-Path (Join-Path $WaitlistRoot 'angular.json'))) { throw "Waitlist ETL project not found: $WaitlistRoot" }
  $out = Join-Path $build 'waitlist-etl'
  # The tool's index.html has <base href="/">, so it must be told it lives under /waitlist-etl/ (routing is hash based).
  Invoke-Ng $WaitlistRoot @('build', '--configuration', 'production', '--base-href', '/waitlist-etl/', '--output-path', $out)
  Publish-Folder (Join-Path $out 'browser') (Join-Path $publish 'waitlist-etl') (Join-Path $here 'waitlist-etl.web.config')
  Write-Host "   -> $(Join-Path $publish 'waitlist-etl')" -ForegroundColor Green
}

if (-not $SkipHub) {
  Write-Host '== Building Automation Hub (production) ==' -ForegroundColor Cyan
  $out = Join-Path $build 'hub'
  Invoke-Ng $hubDir @('build', '--configuration', 'production', '--output-path', $out)
  Publish-Folder (Join-Path $out 'browser') (Join-Path $publish 'hub') (Join-Path $here 'hub.web.config')
  Write-Host "   -> $(Join-Path $publish 'hub')" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Done. Next: create the IIS site / virtual application as described in deploy\iis\README.md' -ForegroundColor Cyan
