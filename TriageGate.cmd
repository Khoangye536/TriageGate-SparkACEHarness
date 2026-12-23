@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if not "%~1"=="" goto dropped
echo.
echo   TriageGate 2.0
echo   [1] Xem ket qua Spark da luu
echo   [2] Chay lai Spark tren 12 yeu cau mau
echo   [3] Chay 16 yeu cau Viet - Anh, tu chon cau hinh
echo   [4] Kiem tra thiet bi
echo   [5] Kiem tra tep dau ra gan nhat
echo.
echo   Keo tep CSV, JSON hoac JSONL vao TriageGate.cmd de xu ly du lieu cua ban.
choice /c 12345 /n /m "Chon 1-5: "
if errorlevel 5 goto check
if errorlevel 4 goto doctor
if errorlevel 3 goto second
if errorlevel 2 goto live
start "" "%~dp0Xem-mau.html"
exit /b 0
:dropped
node app.mjs run "%~f1" --open
goto done
:second
node app.mjs run data\validation.json --open
goto done
:check
node app.mjs verify
goto done
:doctor
node app.mjs doctor
goto done
:live
node app.mjs run --fresh --engine spark --open
:done
if errorlevel 1 echo Kiem tra README.md hoac chay Chuan-bi.cmd de su dung Spark.
pause
