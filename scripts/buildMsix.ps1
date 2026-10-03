param(
  [switch]$Store,
  [switch]$Test,
  [string]$Version = '',
  [string]$PackageName = $env:MSIX_PACKAGE_NAME,
  [string]$Publisher = $env:MSIX_PUBLISHER,
  [string]$PublisherDisplayName = $env:MSIX_PUBLISHER_DISPLAY_NAME,
  [string]$DisplayName = $env:MSIX_DISPLAY_NAME
)

$ErrorActionPreference = 'Stop'

if ($Store -and $Test) {
  throw 'Use -Store ou -Test, nao os dois.'
}

if (-not $Store -and -not $Test) {
  $Test = $true
}

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tauriConfigPath = Join-Path $root 'src-tauri\tauri.conf.json'
$tauriConfig = Get-Content -Raw $tauriConfigPath | ConvertFrom-Json
if (-not $Version -and $env:MSIX_VERSION) { $Version = $env:MSIX_VERSION }
$resolvedVersion = if ($Version) { $Version } elseif ($Store) { '1.0.2' } else { [string]$tauriConfig.version }
$packageVersion = "$resolvedVersion.0"

if ($Store) {
  $storeName = 'ervinkn.useemy'
  $storePublisher = 'CN=692CABCA-CACE-4976-8C7D-BD41C9E9A2BC'
  $storePublisherDisplayName = 'ervinkn'
  $PackageName = if ($PackageName) { $PackageName } else { $storeName }
  $Publisher = if ($Publisher) { $Publisher } else { $storePublisher }
  $PublisherDisplayName = if ($PublisherDisplayName) { $PublisherDisplayName } else { $storePublisherDisplayName }
  if ($PackageName -cne $storeName -or $Publisher -cne $storePublisher -or $PublisherDisplayName -cne $storePublisherDisplayName) {
    throw 'A identidade MSIX deve corresponder exatamente a Product identity do useemy no Partner Center.'
  }
} else {
  $PackageName = if ($PackageName) { $PackageName } else { 'com.useemy.mascot.dev' }
  $Publisher = if ($Publisher) { $Publisher } else { 'CN=Emy Mascote Development' }
  $PublisherDisplayName = if ($PublisherDisplayName) { $PublisherDisplayName } else { 'Emy Mascote Development' }
}
$DisplayName = if ($DisplayName) { $DisplayName } elseif ($Store) { 'useemy' } else { 'Emy Mascote' }

$exe = Join-Path $root 'src-tauri\target\release\emy-mascot.exe'
if (-not (Test-Path $exe)) {
  throw "Executavel nao encontrado em $exe. Execute npm run desktop:build antes."
}

$sdkRoot = 'C:\Program Files (x86)\Windows Kits\10\bin'
$makeAppx = Get-ChildItem $sdkRoot -Recurse -Filter 'makeappx.exe' -File -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match '\\x64\\makeappx\.exe$' } |
  Sort-Object FullName -Descending |
  Select-Object -First 1
if (-not $makeAppx) {
  throw 'makeappx.exe nao foi encontrado no Windows SDK.'
}

$outputRoot = Join-Path $root 'release\msix'
$staging = Join-Path $outputRoot "EmyMascote_$resolvedVersion`_x64"
$packageFileName = if ($Store) { "useemy_$packageVersion`_x64_f11xkbz9f91km.msix" } else { "Emy Mascote_$resolvedVersion`_x64.msix" }
$packagePath = Join-Path $outputRoot $packageFileName

if (Test-Path $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $staging 'Assets') -Force | Out-Null
New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null

Copy-Item -LiteralPath $exe -Destination (Join-Path $staging 'EmyMascote.exe') -Force

$iconNames = @(
  'StoreLogo.png',
  'Square44x44Logo.png',
  'Square71x71Logo.png',
  'Square150x150Logo.png',
  'Square310x310Logo.png'
)
foreach ($iconName in $iconNames) {
  $iconPath = Join-Path $root "src-tauri\icons\$iconName"
  if (-not (Test-Path $iconPath)) { throw "Icone obrigatorio nao encontrado: $iconPath" }
  Copy-Item -LiteralPath $iconPath -Destination (Join-Path $staging "Assets\$iconName") -Force
}

function Escape-Xml([string]$value) {
  return [System.Security.SecurityElement]::Escape($value)
}

$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package
  xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap uap10 rescap">
  <Identity
    Name="$(Escape-Xml $PackageName)"
    Publisher="$(Escape-Xml $Publisher)"
    Version="$packageVersion"
    ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>$(Escape-Xml $DisplayName)</DisplayName>
    <PublisherDisplayName>$(Escape-Xml $PublisherDisplayName)</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Resources>
    <Resource Language="pt-BR" />
  </Resources>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
    <DeviceCapability Name="microphone" />
  </Capabilities>
  <Applications>
    <Application
      Id="EmyMascote"
      Executable="EmyMascote.exe"
      uap10:RuntimeBehavior="packagedClassicApp"
      uap10:TrustLevel="mediumIL">
      <uap:VisualElements
        AppListEntry="default"
        DisplayName="$(Escape-Xml $DisplayName)"
        Description="Mascote desktop da Emy"
        BackgroundColor="#0B0D12"
        Square150x150Logo="Assets\Square150x150Logo.png"
        Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile
          Square71x71Logo="Assets\Square71x71Logo.png" />
      </uap:VisualElements>
    </Application>
  </Applications>
</Package>
"@
$manifest | Set-Content -LiteralPath (Join-Path $staging 'AppxManifest.xml') -Encoding utf8

& $makeAppx.FullName pack /o /h SHA256 /d $staging /p $packagePath
if ($LASTEXITCODE -ne 0) { throw "makeappx.exe falhou com codigo $LASTEXITCODE." }

Write-Output "MSIX criado: $packagePath"
if ($Test) {
  Write-Output 'Pacote de teste criado sem assinatura; ele serve para validar o manifesto e o empacotamento.'
} else {
  Write-Output 'Pacote preparado para submissao; a Microsoft assina o pacote apos a certificacao.'
}
