$ErrorActionPreference = 'Stop'
$runtimePath = Join-Path $PSScriptRoot '.public-runtime.json'
if (Test-Path -LiteralPath $runtimePath) {
    $active = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
    $binaryPath = Join-Path $PSScriptRoot 'tools\cloudflared.exe'
    $tunnel = Get-Process -Id $active.pid -ErrorAction SilentlyContinue
    if ($tunnel -and $tunnel.Path -eq $binaryPath -and $tunnel.StartTime.ToUniversalTime().ToString('o') -eq $active.startedAt) { Stop-Process -Id $tunnel.Id }
    Remove-Item -LiteralPath $runtimePath
}
foreach ($relativePath in @('public\public-link.json','.public-url.txt')) {
    $file = Join-Path $PSScriptRoot $relativePath
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
Set-Content -LiteralPath (Join-Path $PSScriptRoot '.public-status.txt') -Value 'Stopped' -Encoding utf8
Write-Host 'Public access is closed. Your local game is still running.'
