@echo off
title SigmaStory — Git Save Checkpoint
cd /d "%~dp0"

where git >nul 2>&1
if errorlevel 1 (
  echo [SigmaStory] Git is not installed or not in PATH.
  echo Install Git for Windows from https://git-scm.com/download/win
  pause
  exit /b 1
)

if not exist ".git" (
  echo [SigmaStory] Initializing Git repository for save-slot checkpoints...
  git init
  git branch -M main
)

echo.
echo [SigmaStory] 1/2 Running TypeScript + Vite build (npm run build)...
call npm run build
if errorlevel 1 (
  echo.
  echo [SigmaStory] Build failed! Fix errors before saving a checkpoint.
  pause
  exit /b 1
)

echo.
echo [SigmaStory] 2/2 Running integration tests (npm test)...
call npm test
if errorlevel 1 (
  echo.
  echo [SigmaStory] Warning: npm test reported an issue above.
  set /p CONT="Commit checkpoint anyway? (y/N): "
  if /i not "%CONT%"=="y" exit /b 1
)

echo.
git status -s
echo.
set /p MSG="Enter checkpoint note (or press Enter for timestamp): "
if "%MSG%"=="" (
  for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm'"') do set STAMP=%%i
  set MSG=Checkpoint save (%STAMP%)
)

git add -A
git diff --cached --quiet
if not errorlevel 1 (
  echo.
  echo [SigmaStory] Nothing new to commit - working tree is already saved!
  pause
  exit /b 0
)

git commit -m "%MSG%"
if not errorlevel 1 goto saved

echo.
echo [SigmaStory] The quick checks above found a problem, so nothing was saved yet.
set FORCE=
set /p FORCE="Save the checkpoint anyway? (y/N): "
if /i not "%FORCE%"=="y" goto notsaved
git commit --no-verify -m "%MSG%"
if not errorlevel 1 goto saved

:notsaved
echo.
echo [SigmaStory] Checkpoint NOT saved. Your files are unchanged.
pause
exit /b 1

:saved
echo.
echo [SigmaStory] Checkpoint saved! View save slots anytime with: git log --oneline
pause
