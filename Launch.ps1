param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$runtimePath = Join-Path $PSScriptRoot '.runtime.json'
$expectedVersion = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'package.json') -Raw | ConvertFrom-Json).version
$active = $null
if (Test-Path -LiteralPath $runtimePath) {
    try {
        $candidate = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
        $health = Invoke-RestMethod -Uri ('http://127.0.0.1:' + $candidate.port + '/health') -TimeoutSec 3
        if ($health.ok -and $candidate.launcher -and $health.version -eq $expectedVersion) { $active = $candidate }
        elseif ($health.ok) {
            Write-Host 'Applying the current game version. Rooms and in-memory API keys will reset.'
            $hostSecret = ([uri]$candidate.url).Fragment.Substring(6)
            Invoke-RestMethod -Uri ('http://127.0.0.1:' + $candidate.port + '/api/shutdown') -Method Post -Headers @{ Authorization = 'Bearer ' + $hostSecret } -TimeoutSec 3 | Out-Null
            for ($stopAttempt = 0; $stopAttempt -lt 40; $stopAttempt++) {
                Start-Sleep -Milliseconds 150
                if (-not (Get-Process -Id $candidate.pid -ErrorAction SilentlyContinue)) { break }
            }
            if (Get-Process -Id $candidate.pid -ErrorAction SilentlyContinue) {
                throw 'The previous game server is still stopping. Please wait a moment and launch again.'
            }
        }
    } catch {
        if ($health -and $health.ok) { throw ('Could not safely restart the existing game server: ' + $_.Exception.Message) }
    }
}
if (-not $active) {
    $nodePath = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
    if (-not $nodePath) { throw 'Node.js 20+ is required. Install it from https://nodejs.org and run Launch.cmd again.' }
    $logPath = Join-Path $PSScriptRoot 'server.log'
    $errorPath = Join-Path $PSScriptRoot 'server-error.log'
    $gameServerPath = Join-Path $PSScriptRoot 'server.mjs'
    $env:SAKURA_LAUNCHER = '1'
    $serverProcess = Start-Process -FilePath $nodePath -ArgumentList @('"' + $gameServerPath + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput $logPath -RedirectStandardError $errorPath -PassThru
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Milliseconds 250
        if (Test-Path -LiteralPath $runtimePath) {
            $candidate = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
            if ($candidate.pid -eq $serverProcess.Id) { $active = $candidate; break }
        }
        if ($serverProcess.HasExited) { throw ('The game server stopped. Check ' + $errorPath) }
    }
}
if (-not $active) { throw 'Server startup timed out. Check server-error.log.' }
Write-Host 'Sakura World is ready. Opening your host window...'
if (-not $NoBrowser) { Start-Process $active.url }
