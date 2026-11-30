# Fix AAPT2 daemon timeouts on Windows (common with spaces in user profile path).
# Run from PowerShell:  .\fix-aapt2.ps1

$ErrorActionPreference = "Stop"

$studioJbr = "C:\Program Files\Android\Android Studio\jbr"
if (-not (Test-Path "$studioJbr\bin\java.exe")) {
  Write-Error "Android Studio JBR introuvable: $studioJbr"
}

$env:JAVA_HOME = $studioJbr
$env:GRADLE_USER_HOME = "C:\gradle-home"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

New-Item -ItemType Directory -Force -Path $env:GRADLE_USER_HOME | Out-Null

Write-Host "==> JAVA_HOME=$env:JAVA_HOME"
Write-Host "==> GRADLE_USER_HOME=$env:GRADLE_USER_HOME (sans espace = important pour AAPT2)"

Get-Process aapt2 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

Set-Location $PSScriptRoot
& .\gradlew.bat --stop
& .\gradlew.bat clean
& .\gradlew.bat :app:assembleDebug --no-daemon --max-workers=2

Write-Host ""
Write-Host "OK si assembleDebug a reussi."
Write-Host "Dans Android Studio: Settings > Build Tools > Gradle > Gradle user home = C:\gradle-home"
Write-Host "Puis File > Invalidate Caches / Restart, et Rebuild."
