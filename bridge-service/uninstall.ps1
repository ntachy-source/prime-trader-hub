param([string]$ServiceName = "PrimeChopperBridge")
if (Get-Service $ServiceName -ErrorAction SilentlyContinue) {
  Stop-Service $ServiceName -ErrorAction SilentlyContinue
  sc.exe delete $ServiceName | Out-Null
  Write-Host "Uninstalled $ServiceName"
} else { Write-Host "$ServiceName not installed" }
