# Prime Chopper Bridge Service installer.
# Run in an elevated PowerShell prompt.
[CmdletBinding()]
param(
  [string]$InstallDir = "C:\PrimeChopper\Bridge",
  [string]$ServiceName = "PrimeChopperBridge"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
New-Item -ItemType Directory -Force -Path "C:\PrimeChopper\mt-data" | Out-Null

Write-Host "Publishing Bridge Service..."
dotnet publish "$PSScriptRoot\PrimeChopper.Bridge\PrimeChopper.Bridge.csproj" -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $InstallDir

if (-not (Test-Path "$InstallDir\appsettings.json")) {
  Copy-Item "$PSScriptRoot\PrimeChopper.Bridge\appsettings.example.json" "$InstallDir\appsettings.json"
  Write-Warning "Edit $InstallDir\appsettings.json with your BackendUrl and ApiKey before starting the service."
}

if (Get-Service $ServiceName -ErrorAction SilentlyContinue) {
  Stop-Service $ServiceName -ErrorAction SilentlyContinue
  sc.exe delete $ServiceName | Out-Null
  Start-Sleep -Seconds 2
}

sc.exe create $ServiceName binPath= "$InstallDir\PrimeChopper.Bridge.exe" start= auto DisplayName= "Prime Chopper Bridge" | Out-Null
sc.exe description $ServiceName "Bridges MetaTrader 4/5 Expert Advisor telemetry to the Prime Chopper backend." | Out-Null
sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/30000 | Out-Null

Write-Host "Installed. Start with: Start-Service $ServiceName"
Write-Host "Logs: $InstallDir\logs\"
