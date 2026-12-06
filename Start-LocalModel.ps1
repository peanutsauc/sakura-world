param([string]$ModelDirectory=$env:SAKURA_MODEL_DIRECTORY,[int]$Port=8081)
$ErrorActionPreference='Stop'
$configPath=Join-Path $PSScriptRoot 'local-model.config.json'
if(-not $ModelDirectory -and (Test-Path -LiteralPath $configPath)){$ModelDirectory=(Get-Content -LiteralPath $configPath -Raw -Encoding utf8|ConvertFrom-Json).modelDirectory}
if(-not $ModelDirectory){$ModelDirectory=Join-Path $PSScriptRoot 'models\Qwen3-VL-4B'}
$runtimePath=Join-Path $PSScriptRoot '.local-model-runtime.json'
$exePath=Join-Path $PSScriptRoot 'tools\llama\llama-server.exe'
$modelPath=Join-Path $ModelDirectory 'Qwen3VL-4B-Instruct-Q4_K_M.gguf'
$projectorPath=Join-Path $ModelDirectory 'mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf'
foreach($requiredPath in @($exePath,$modelPath,$projectorPath)){if(-not(Test-Path -LiteralPath $requiredPath)){throw ('Missing: '+$requiredPath+'. See LOCAL-MODELS.md.')}}
$baseAddress='http://127.0.0.1:'+$Port
try{$models=Invoke-RestMethod -Uri ($baseAddress+'/v1/models') -TimeoutSec 2}catch{$models=$null}
if($models){if($models.data.id -contains 'qwen3-vl-4b'){Write-Host ('Qwen is already ready at '+$baseAddress+'/v1');return};throw ('Port '+$Port+' is occupied by another model service.')}
$arguments=@('-m',('"'+$modelPath+'"'),'--mmproj',('"'+$projectorPath+'"'),'--alias','qwen3-vl-4b','--host','127.0.0.1','--port',"$Port",'-ngl','99','-c','8192','-np','1','--image-min-tokens','256','--image-max-tokens','512','--no-webui','--cors-origins','localhost')
$modelProcess=Start-Process -FilePath $exePath -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'local-model.log') -RedirectStandardError (Join-Path $PSScriptRoot 'local-model-error.log') -PassThru
@{pid=$modelProcess.Id;port=$Port;executable=$exePath;model=$modelPath;startedAt=$modelProcess.StartTime.ToUniversalTime().ToString('o')}|ConvertTo-Json|Set-Content -LiteralPath $runtimePath -Encoding utf8
Write-Host 'Loading Qwen3-VL on GPU. The first load may take a minute...'
for($attempt=0;$attempt -lt 240;$attempt++){
  Start-Sleep -Milliseconds 500
  if($modelProcess.HasExited){throw 'Model stopped. Check local-model-error.log.'}
  try{$health=Invoke-RestMethod -Uri ($baseAddress+'/health') -TimeoutSec 2;if($health.status -eq 'ok'){Write-Host ('Local Qwen is ready at '+$baseAddress+'/v1');return}}catch{}
}
throw 'Model loading timed out. Check local-model-error.log; do not start another copy.'
