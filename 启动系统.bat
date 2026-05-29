@echo off
chcp 65001 >nul

set LOGFILE="%~dp0startup.log"

:: Find node.exe
set NODE=node
set NPM=npm
where node >nul 2>nul
if %errorlevel% equ 0 goto NODE_OK
if exist "C:\Program Files\nodejs\node.exe" set NODE="C:\Program Files\nodejs\node.exe" & set NPM="C:\Program Files\nodejs\npm.cmd" & goto NODE_OK
if exist "C:\Program Files (x86)\nodejs\node.exe" set NODE="C:\Program Files (x86)\nodejs\node.exe" & set NPM="C:\Program Files (x86)\nodejs\npm.cmd" & goto NODE_OK
if exist "C:\nodejs\node.exe" set NODE="C:\nodejs\node.exe" & set NPM="C:\nodejs\npm.cmd" & goto NODE_OK
if exist "D:\nodejs\node.exe" set NODE="D:\nodejs\node.exe" & set NPM="D:\nodejs\npm.cmd" & goto NODE_OK
if exist "%~dp0node\node.exe" set NODE="%~dp0node\node.exe" & set NPM="%~dp0node\npm.cmd" & goto NODE_OK
echo NODE_NOT_FOUND
pause
exit /b 1

:NODE_OK
cd /d "%~dp0backend"
if not exist "node_modules" (
    echo Installing...
    call %NPM% install --loglevel=error
    if errorlevel 1 pause & exit /b 1
)

echo Starting... > %LOGFILE%
start /B %NODE% server.js > %LOGFILE% 2>&1

:: Wait for server
for /L %%i in (1,1,15) do (
    timeout /t 1 /nobreak >nul
    curl -s http://localhost:3000 >nul 2>nul
    if not errorlevel 1 goto RUNNING
)
echo Timeout. Try http://localhost:3000
pause
exit /b 1

:RUNNING
start http://localhost:3000
exit /b 0
