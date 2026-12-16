@echo off
cd /d "%~dp0"
"%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python-exit-code 1 --python assets-source/blender/meadow.py
if errorlevel 1 pause
