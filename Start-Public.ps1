param([string]$RoomCode = '')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$statusPath = Join-Path $PSScriptRoot '.public-status.txt'
$runtimePath = Join-Path $PSScriptRoot '.public-runtime.json'
$linkPath = Join-Path $PSScriptRoot 'public\public-link.json'
$urlPath = Join-Path $PSScriptRoot '.public-url.txt'
try {
    Set-Content -LiteralPath $statusPath -Value 'Starting public tunnel...' -Encoding utf8
    & (Join-Path $PSScriptRoot 'Launch.ps1') -NoBrowser
    $game = Get-Content -LiteralPath (Join-Path $PSScriptRoot '.runtime.json') -Raw | ConvertFrom-Json
    $binaryPath = Join-Path $PSScriptRoot 'tools\cloudflared.exe'
    New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'tools') -Force | Out-Null
    if (-not (Test-Path -LiteralPath $binaryPath)) {
        Write-Host 'Downloading the official Cloudflare Tunnel tool...'
        Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $binaryPath -TimeoutSec 90
    }
    if (Test-Path -LiteralPath $runtimePath) {
        $old = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
        $oldProcess = Get-Process -Id $old.pid -ErrorAction SilentlyContinue
        if ($oldProcess -and $oldProcess.Path -eq $binaryPath -and $oldProcess.StartTime.ToUniversalTime().ToString('o') -eq $old.startedAt -and $old.port -eq $game.port) {
            Write-Host ('Public game link: ' + $old.url)
            Set-Content -LiteralPath $statusPath -Value ('Running: ' + $old.url) -Encoding utf8
            exit 0
        }
        if ($oldProcess -and $oldProcess.Path -eq $binaryPath -and $oldProcess.StartTime.ToUniversalTime().ToString('o') -eq $old.startedAt) { Stop-Process -Id $oldProcess.Id }
    }
    $outLog = Join-Path $PSScriptRoot 'public-tunnel.log'
    $errorLog = Join-Path $PSScriptRoot 'public-tunnel-error.log'
    $tunnel = Start-Process -FilePath $binaryPath -ArgumentList @('tunnel','--no-autoupdate','--url',('http://127.0.0.1:' + $game.port),'--protocol','http2') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errorLog -PassThru
    $publicUrl = $null
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        Start-Sleep -Milliseconds 500
        $logs = ''
        foreach ($log in @($outLog,$errorLog)) { if (Test-Path -LiteralPath $log) { $logs += Get-Content -LiteralPath $log -Raw } }
        $tunnel.Refresh()
        if ($tunnel.HasExited) { throw 'Cloudflare Tunnel stopped. Check public-tunnel-error.log.' }
        $match = [regex]::Match($logs,'https://(?!api\.)[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com')
        if ($match.Success -and $logs -match 'Registered tunnel connection') { $publicUrl = $match.Value; break }
    }
    if (-not $publicUrl) { Stop-Process -Id $tunnel.Id -ErrorAction SilentlyContinue; throw 'Cloudflare Tunnel did not return a public URL. Check public-tunnel-error.log.' }
    $public = @{pid=$tunnel.Id;startedAt=$tunnel.StartTime.ToUniversalTime().ToString('o');port=$game.port;url=$publicUrl}
    $public | ConvertTo-Json -Compress | Set-Content -LiteralPath $runtimePath -Encoding utf8
    @{url=$publicUrl;port=$game.port} | ConvertTo-Json -Compress | Set-Content -LiteralPath $linkPath -Encoding utf8
    $invite = if ($RoomCode -match '^[A-Za-z0-9]{6}$') { $publicUrl + '/?room=' + $RoomCode.ToUpperInvariant() } else { $publicUrl + '/' }
    Set-Content -LiteralPath $urlPath -Value $invite -Encoding utf8
    Set-Content -LiteralPath $statusPath -Value ('Running: ' + $invite) -Encoding utf8
    Write-Host ''
    Write-Host ('Public game link: ' + $invite)
    Write-Host 'Keep your computer and game running. Click Invite in the game to copy a room link.'
    Write-Host 'Run Stop-Public.cmd to close public access. No API keys or host tokens are included in this link.'
} catch {
    Set-Content -LiteralPath $statusPath -Value ('Failed: ' + $_.Exception.Message) -Encoding utf8
    throw
}
