@echo off
chcp 65001 >nul
title MLM 系统一键启动
setlocal enabledelayedexpansion

echo ==========================================
echo   MLM 分销系统 - 一键启动
echo ==========================================
echo.

:: 项目根目录（脚本所在目录）
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"
set "REDIS=C:\Users\arens\software\redis\redis-server.exe"
set "REDIS_CLI=C:\Users\arens\software\redis\redis-cli.exe"

:: ---------- 1. 检查 PostgreSQL（Windows 服务，通常已自启） ----------
echo [1/4] 检查 PostgreSQL 数据库...
netstat -ano | findstr ":5432" | findstr "LISTENING" >nul 2>&1
if !errorlevel!==0 (
    echo        PostgreSQL 已在运行 ^(5432^)
) else (
    echo        PostgreSQL 未运行，尝试启动服务...
    net start postgresql-x64-16 >nul 2>&1
    if !errorlevel!==0 (
        echo        PostgreSQL 服务已启动
    ) else (
        echo        [警告] 无法启动 PostgreSQL，请确认已安装并设置密码为 postgres
    )
)
echo.

:: ---------- 2. 检查并启动 Redis ----------
echo [2/4] 检查 Redis...
"%REDIS_CLI%" -p 6379 ping >nul 2>&1
if !errorlevel!==0 (
    echo        Redis 已在运行 ^(6379^)
) else (
    echo        正在启动 Redis...
    start "" /min "%REDIS%" --port 6379
    timeout /t 3 /nobreak >nul
    "%REDIS_CLI%" -p 6379 ping >nul 2>&1
    if !errorlevel!==0 (
        echo        Redis 启动成功 ^(6379^)
    ) else (
        echo        [警告] Redis 启动失败，请检查 %REDIS%
    )
)
echo.

:: ---------- 3. 启动后端 ----------
echo [3/4] 启动后端服务 ^(端口 3000^)...
netstat -ano | findstr ":3000" | findstr "LISTENING" >nul 2>&1
if !errorlevel!==0 (
    echo        后端已在运行 ^(3000^)
) else (
    start "" /min cmd /c "cd /d %BACKEND% && node dist/main.js"
    echo        后端启动中，等待就绪...
    timeout /t 6 /nobreak >nul
)
echo.

:: ---------- 4. 启动前端 ----------
echo [4/4] 启动前端页面 ^(端口 5173^)...
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul 2>&1
if !errorlevel!==0 (
    echo        前端已在运行 ^(5173^)
) else (
    start "" /min cmd /c "cd /d %FRONTEND% && npm run dev"
    echo        前端启动中，等待就绪...
    timeout /t 8 /nobreak >nul
)
echo.

:: ---------- 打开浏览器 ----------
echo 全部启动完成，正在打开浏览器...
timeout /t 2 /nobreak >nul
start http://localhost:5173

echo.
echo ==========================================
echo   启动完成！
echo   访问地址： http://localhost:5173
echo   登录账号： admin / 见文档或种子数据
echo.
echo   三个窗口分别对应：Redis / 后端 / 前端
echo   关闭窗口即停止对应服务
echo ==========================================
echo.
pause
