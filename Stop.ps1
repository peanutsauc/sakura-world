$ErrorActionPreference = 'Stop'
$publicStopPath = Join-Path $PSScriptRoot 'Stop-Public.ps1'
if (Test-Path -LiteralPath $publicStopPath) { & $publicStopPath }
$runtimePath = Join-Path $PSScriptRoot '.runtime.json'
if (-not (Test-Path -LiteralPath $runtimePath)) { Write-Host 'No running server found.'; exit 0 }
$active = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
$hostSecret = ([uri]$active.url).Fragment.Substring(6)
try {
    Invoke-RestMethod -Uri ('http://127.0.0.1:' + $active.port + '/api/shutdown') -Method Post -Headers @{ Authorization = 'Bearer ' + $hostSecret } -TimeoutSec 3 | Out-Null
    Write-Host 'Sakura World has stopped.'
} catch { Write-Host 'Server is already stopped or unavailable.' }
