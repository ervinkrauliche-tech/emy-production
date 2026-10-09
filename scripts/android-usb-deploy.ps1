param(
  [string]$Serial = "",
  [switch]$FullSync,
  [switch]$SkipInstall,
  [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$androidRoot = Join-Path $projectRoot "android"
$apkPath = Join-Path $androidRoot "app\build\outputs\apk\debug\app-debug.apk"
$appId = "com.base69acd7590b31bc48d103fbcf.app.dev"

function Invoke-Step {
  param([string]$Name, [scriptblock]$Action)
  $started = Get-Date
  Write-Host ""
  Write-Host "==> $Name" -ForegroundColor Cyan
  & $Action
  if ($LASTEXITCODE -ne 0) {
    throw "$Name falhou com codigo $LASTEXITCODE."
  }
  $elapsed = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
  Write-Host "<== $Name OK ($elapsed s)" -ForegroundColor Green
}

function Resolve-Adb {
  $fromPath = Get-Command adb -ErrorAction SilentlyContinue
  if ($fromPath) { return $fromPath.Source }

  $candidates = @()
  if ($env:LOCALAPPDATA) { $candidates += (Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe") }
  if ($env:ANDROID_HOME) { $candidates += (Join-Path $env:ANDROID_HOME "platform-tools\adb.exe") }
  if ($env:ANDROID_SDK_ROOT) { $candidates += (Join-Path $env:ANDROID_SDK_ROOT "platform-tools\adb.exe") }
  $candidates = @($candidates | Where-Object { Test-Path $_ })

  if ($candidates.Count -gt 0) { return $candidates[0] }
  throw "ADB nao encontrado. Instale/aponte o Android SDK platform-tools."
}

function Resolve-DeviceSerial {
  param([string]$AdbPath, [string]$RequestedSerial)

  $lines = & $AdbPath devices
  if ($LASTEXITCODE -ne 0) { throw "Nao foi possivel consultar o ADB." }

  $authorized = @()
  $unauthorized = @()
  foreach ($line in $lines) {
    if ($line -match "^([^\s]+)\s+device$") { $authorized += $Matches[1] }
    elseif ($line -match "^([^\s]+)\s+unauthorized$") { $unauthorized += $Matches[1] }
  }

  if ($RequestedSerial) {
    if ($authorized -contains $RequestedSerial) { return $RequestedSerial }
    throw "O aparelho '$RequestedSerial' nao esta conectado/autorizado no ADB."
  }

  if ($authorized.Count -eq 1) { return $authorized[0] }
  if ($authorized.Count -gt 1) {
    throw "Ha mais de um aparelho conectado. Use -Serial <serial>."
  }
  if ($unauthorized.Count -gt 0) {
    throw "Celular detectado, mas nao autorizado. Desbloqueie o celular e aceite 'Permitir depuracao USB'."
  }

  throw "Nenhum celular ADB conectado. Conecte por USB, ative Depuracao USB e autorize este PC."
}

Push-Location $projectRoot
try {
  Invoke-Step "Build web (Vite)" { npm run build }

  if ($FullSync) {
    Invoke-Step "Capacitor sync Android" { npx cap sync android }
  } else {
    Invoke-Step "Capacitor copy Android" { npx cap copy android }
  }

  Push-Location $androidRoot
  try {
    Invoke-Step "Gradle assembleDebug" { .\gradlew.bat assembleDebug }
  } finally {
    Pop-Location
  }

  if (!(Test-Path $apkPath)) {
    throw "APK nao encontrado em: $apkPath"
  }

  $apk = Get-Item $apkPath
  Write-Host ""
  Write-Host ("APK: {0} ({1:N1} MB)" -f $apk.FullName, ($apk.Length / 1MB)) -ForegroundColor Yellow

  if ($SkipInstall) {
    Write-Host "Build concluido; instalacao ignorada por -SkipInstall." -ForegroundColor Yellow
    exit 0
  }

  $adb = Resolve-Adb
  $device = Resolve-DeviceSerial -AdbPath $adb -RequestedSerial $Serial
  Write-Host "Celular: $device" -ForegroundColor Yellow

  Invoke-Step "Instalar APK por cima (preserva dados)" {
    & $adb -s $device install -r $apkPath
  }

  if (-not $NoLaunch) {
    Invoke-Step "Abrir Emy no celular" {
      & $adb -s $device shell am force-stop $appId
      & $adb -s $device shell am start -n "$appId/com.base69acd7590b31bc48d103fbcf.app.MainActivity"
    }
  }

  Write-Host ""
  Write-Host "Emy atualizada no celular." -ForegroundColor Green
} finally {
  Pop-Location
}
