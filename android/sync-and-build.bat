@echo off
setlocal
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "GRADLE_USER_HOME=C:\gradle-home"
set "PATH=%JAVA_HOME%\bin;%PATH%"
set "NODE_OPTIONS=--max-old-space-size=8192"
if not exist "C:\gradle-home" mkdir "C:\gradle-home"

cd /d "%~dp0.."
echo Building web...
call npm run build
if errorlevel 1 exit /b 1

echo Cap sync...
call npx cap sync android
if errorlevel 1 exit /b 1

echo DONE
exit /b 0
