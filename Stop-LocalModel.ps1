$ErrorActionPreference='Stop'
$runtimePath=Join-Path $PSScriptRoot '.local-model-runtime.json'
if(-not(Test-Path -LiteralPath $runtimePath)){Write-Host 'No managed local model process.';return}
$runtime=Get-Content -LiteralPath $runtimePath -Raw -Encoding utf8|ConvertFrom-Json
$modelProcess=Get-Process -Id $runtime.pid -ErrorAction SilentlyContinue
if($modelProcess){
  $expectedPath=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'tools\llama\llama-server.exe'))
  if($modelProcess.Path -ne $expectedPath -or [Math]::Abs(($modelProcess.StartTime.ToUniversalTime()-[datetime]::Parse($runtime.startedAt).ToUniversalTime()).TotalSeconds) -gt 1){throw 'Process identity changed; refusing to stop an unrelated process.'}
  Stop-Process -Id $modelProcess.Id
}
Remove-Item -LiteralPath $runtimePath
Write-Host 'Local model stopped. GPU memory released.'
