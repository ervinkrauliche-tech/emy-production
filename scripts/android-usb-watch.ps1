param(
  [string]$Serial = "",
  [int]$PollMs = 900,
  [int]$DebounceMs = 1200,
  [switch]$NoInitialDeploy
)

$ErrorActionPreference = "Continue"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$deployScript = Join-Path $PSScriptRoot "android-usb-deploy.ps1"

function Get-SourceStamp {
  $roots = @(
    (Join-Path $projectRoot "src"),
    (Join-Path $projectRoot "public")
  )

  $files = @()
  foreach ($dir in $roots) {
    if (Test-Path $dir) {
      $files += Get-ChildItem $dir -Recurse -File -ErrorAction SilentlyContinue
    }
  }

  foreach ($name in @(
    "index.html",
    "package.json",
    "vite.config.js",
    "tailwind.config.js",
    "postcss.config.js",
    "capacitor.config.ts"
  )) {
    $p = Join-Path $projectRoot $name
    if (Test-Path $p) { $files += Get-Item $p }
  }

  if ($files.Count -eq 0) { return 0L }
  return [long](($files | Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum.Ticks)
}

function Invoke-Deploy {
  Write-Host ""
  Write-Host "Mudanca detectada -> gerando e atualizando APK real..." -ForegroundColor Magenta
  try {
    if ($Serial) {
      & $deployScript -Serial $Serial
    } else {
      & $deployScript
    }
  } catch {
    Write-Host ""
    Write-Host ("Deploy falhou: " + $_.Exception.Message) -ForegroundColor Red
    Write-Host "O watcher continua ativo; corrija/conecte o celular e salve qualquer arquivo para tentar de novo." -ForegroundColor DarkYellow
  }
}

Write-Host "EMY Android USB Watch" -ForegroundColor Cyan
Write-Host "Sem Vite dev server, sem Chrome e sem localhost." -ForegroundColor DarkGray
Write-Host "Observando src/, public/ e configs do app." -ForegroundColor DarkGray
Write-Host "Ctrl+C encerra." -ForegroundColor DarkGray

$lastStamp = Get-SourceStamp

if (-not $NoInitialDeploy) {
  Invoke-Deploy
  $lastStamp = Get-SourceStamp
}

while ($true) {
  Start-Sleep -Milliseconds $PollMs
  $stamp = Get-SourceStamp

  if ($stamp -ne $lastStamp) {
    Start-Sleep -Milliseconds $DebounceMs
    $lastStamp = Get-SourceStamp
    Invoke-Deploy
    $lastStamp = Get-SourceStamp
  }
}
