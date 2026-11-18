@echo off
chcp 65001 >nul
title MLM 系统 - 停止所有服务
echo ==========================================
echo   停止 MLM 系统所有服务
echo ==========================================
echo.

echo 正在停止前端 ^(端口 5173^)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173" ^| findstr "LISTENING"') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo 正在停止后端 ^(端口 3000^)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo 正在停止 Redis ^(端口 6379^)...
"C:\Users\arens\software\redis\redis-cli.exe" -p 6379 shutdown >nul 2>&1
if errorlevel 1 (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":6379" ^| findstr "LISTENING"') do (
        taskkill /f /pid %%a >nul 2>&1
    )
)

echo.
echo ==========================================
echo   已停止 前端 / 后端 / Redis
echo   PostgreSQL 数据库保持运行 ^(系统服务^)
echo ==========================================
echo.
pause
