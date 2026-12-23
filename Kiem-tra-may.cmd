@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
echo Kiem tra ma nguon va ket qua da luu...
node check.mjs
if errorlevel 1 goto fail
echo Chay Spark moi voi 24 yeu cau mau tren may nay...
node tools\qualify.mjs
if errorlevel 2 goto review
if errorlevel 1 goto fail
echo PASS - Da kiem tra 24 yeu cau mau.
pause
exit /b 0
:review
echo REVIEW - Xem machine-check.json va thu node tools\qualify.mjs --device cpu --profile light
pause
exit /b 2
:fail
echo FAIL - Kiem tra Chuan-bi.cmd va README.md
pause
exit /b 1
