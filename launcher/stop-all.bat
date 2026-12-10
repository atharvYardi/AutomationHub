@echo off
rem Stops everything start-all.bat started.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-all.ps1"
pause
