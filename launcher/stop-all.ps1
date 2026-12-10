<#
  Stops everything that launcher\start-all.ps1 started (the hub and the tools' web + API processes).
  Services that were already running before start-all.ps1 was used are not touched.
#>
$here    = Split-Path -Parent $MyInvocation.MyCommand.Path
$pidFile = Join-Path $here '.pids.json'
if (-not (Test-Path $pidFile)) { Write-Host 'Nothing to stop (no launcher\.pids.json).'; exit 0 }

$entries = Get-Content $pidFile -Raw | ConvertFrom-Json
foreach ($e in @($entries | ForEach-Object { $_ })) {   # the pipeline unrolls the array (Windows PowerShell 5.1)
  if (-not $e.pid) { continue }
  if (Get-Process -Id $e.pid -ErrorAction SilentlyContinue) {
    & taskkill.exe /PID $e.pid /T /F | Out-Null   # /T also ends child processes (node, uvicorn workers)
    Write-Host ("stopped {0} (pid {1})" -f $e.name, $e.pid)
  } else {
    Write-Host ("{0} (pid {1}) was already stopped" -f $e.name, $e.pid)
  }
}
Remove-Item $pidFile -Force
