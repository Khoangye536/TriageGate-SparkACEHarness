@echo off
setlocal
cd /d "%~dp0"
python -I -X utf8 tools\prepare.py
if errorlevel 1 goto error
node app.mjs doctor --engine spark
if errorlevel 1 goto error
echo OK. Open TriageGate.cmd or drop your tickets onto it.
pause
exit /b 0
:error
echo Please see README.md. No files were downloaded.
pause
exit /b 1
