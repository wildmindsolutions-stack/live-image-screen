@echo off
title Kirdar
cd /d "%~dp0"
if not exist node_modules call npm install
node scripts\start.mjs %*
pause
