@echo off
setlocal
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "GRADLE_USER_HOME=C:\gradle-home"
set "PATH=%JAVA_HOME%\bin;%PATH%"

cd /d "%~dp0"

echo Arret des daemons Gradle...
call gradlew.bat --stop >nul 2>&1

echo Suppression du dossier app\build (fichiers verrouilles)...
if exist "app\build" rd /s /q "app\build" 2>nul
if exist "app\build" (
  echo Echec partial - ferme Android Studio puis relance ce script.
  exit /b 1
)

echo OK. Rouvre Android Studio et clique Run (triangle vert).
exit /b 0
