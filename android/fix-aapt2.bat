@echo off
setlocal
REM Fix AAPT2 "Daemon startup failed / Not ready within 30 seconds" on Windows.
REM Cause frequente: chemin utilisateur avec espace + cache Gradle corrompu / daemon bloque.

set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "GRADLE_USER_HOME=C:\gradle-home"
set "PATH=%JAVA_HOME%\bin;%PATH%"
if not exist "C:\gradle-home" mkdir "C:\gradle-home"

echo.
echo === Fermer Android Studio avant de continuer si possible ===
echo JAVA_HOME=%JAVA_HOME%
echo GRADLE_USER_HOME=%GRADLE_USER_HOME%
echo.

taskkill /F /IM aapt2.exe /T >nul 2>&1

cd /d "%~dp0"
echo CWD=%CD%

call gradlew.bat --stop
if errorlevel 1 echo (gradlew --stop ignore)

echo.
echo === Clean + processDebugResources ===
call gradlew.bat clean :app:processDebugResources --no-daemon --max-workers=2 --info > "C:\gradle-home\build-fix.log" 2>&1
set ERR=%ERRORLEVEL%
echo EXIT:%ERR% >> "C:\gradle-home\build-fix.log"
echo.
echo Log: C:\gradle-home\build-fix.log
if "%ERR%"=="0" (
  echo BUILD OK
) else (
  echo BUILD FAILED - ouvre le log ci-dessus
  echo Puis dans Android Studio:
  echo   Settings ^> Build Tools ^> Gradle ^> Gradle user home = C:\gradle-home
  echo   File ^> Invalidate Caches / Restart
  echo   Rebuild Project
)
exit /b %ERR%
