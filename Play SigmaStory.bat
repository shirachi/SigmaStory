@echo off
title SigmaStory Launcher
cd /d "%~dp0"
echo Checking for SigmaStory updates...
node "%~dp0scripts\launcher.mjs" --build-only
if errorlevel 1 (
  echo.
  echo [SigmaStory] Build failed! Press any key to close.
  pause >nul
  exit /b 1
)
echo Starting SigmaStory...
start "" wscript.exe "%~dp0SigmaStory.vbs"
