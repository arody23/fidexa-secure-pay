@echo off
setlocal
REM Produit un APK installable a partager (PAS un base.apk de bundle).
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "GRADLE_USER_HOME=C:\gradle-home"
set "PATH=%JAVA_HOME%\bin;%PATH%"

cd /d "%~dp0"
call gradlew.bat --stop >nul 2>&1
call gradlew.bat :app:assembleDebug --no-daemon --max-workers=2
if errorlevel 1 (
  echo ECHEC build
  exit /b 1
)

echo.
echo APK a partager:
echo   %CD%\app\build\outputs\apk\debug\app-debug.apk
echo.
echo Copie ce fichier sur l'autre telephone et ouvre-le pour installer.
echo Active "Sources inconnues" / installer apps inconnues si demande.
exit /b 0
