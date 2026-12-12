@echo off
cd /d "%~dp0"
echo Starting AstroTune dev server...
npx vite --host --port 5174
pause
