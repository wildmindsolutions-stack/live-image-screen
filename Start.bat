@echo off
title Kirdar
cd /d "%~dp0"
if not exist node_modules call npm install
:run
node scripts\start.mjs %*
if not errorlevel 1 goto done
echo Kirdar stopped. Starting it again in 15 seconds. Close this window to stop it.
timeout /t 15 /nobreak >nul
goto run
:done
pause
