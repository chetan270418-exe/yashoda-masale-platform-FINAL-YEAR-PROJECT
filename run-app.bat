@echo off
setlocal EnableExtensions

rem ---------------------------------------------------------------------------
rem  Yashoda SpiceChain AI - local stack launcher
rem
rem  Fixes in this revision:
rem    * UTF-8 console so the seed scripts' checkmarks and ellipses do not print as mojibake.
rem    * PYTHONUNBUFFERED so backend logs stream instead of sitting in a buffer.
rem    * Preflight checks for PostgreSQL, backend packages and frontend packages.
rem    * "all" is now genuinely one click: it applies pending migrations and
rem      seeds the database when the roles table is empty, before launching.
rem    * "status" probes the health endpoint, not just the listening port.
rem    * Added "restart".
rem ---------------------------------------------------------------------------

chcp 65001 >nul 2>nul
set "PYTHONIOENCODING=utf-8"
set "PYTHONUTF8=1"
set "PYTHONUNBUFFERED=1"

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"

set "CMD=%~1"
if "%CMD%"=="" set "CMD=all"

if /i "%CMD%"=="help" goto :usage
if /i "%CMD%"=="-h" goto :usage
if /i "%CMD%"=="--help" goto :usage
if /i "%CMD%"=="all" goto :run_all
if /i "%CMD%"=="backend" goto :run_backend
if /i "%CMD%"=="frontend" goto :run_frontend
if /i "%CMD%"=="setup" goto :run_setup
if /i "%CMD%"=="setup-full" goto :run_setup_full
if /i "%CMD%"=="status" goto :run_status
if /i "%CMD%"=="stop" goto :run_stop
if /i "%CMD%"=="restart" goto :run_restart

echo [ERROR] Unknown command "%CMD%".
echo.
call :usage
exit /b 1

:run_all
echo ============================================================
echo   Yashoda SpiceChain AI - Local Stack Launcher
echo ============================================================
echo.

call :resolve_python
if errorlevel 1 (
    echo [ERROR] Python 3.11+ was not found on PATH and backend\.venv does not exist.
    echo         Install Python, or create backend\.venv, then run: run-app.bat setup
    exit /b 1
)

call :require_postgres
if errorlevel 1 exit /b 1

call :require_backend_deps
if errorlevel 1 exit /b 1

call :require_frontend_deps
if errorlevel 1 exit /b 1

call :ensure_schema
if errorlevel 1 (
    echo [ERROR] Could not bring the database schema up to date.
    exit /b 1
)

call :ensure_seed
if errorlevel 1 (
    echo [WARNING] The database is up but seeding did not finish cleanly.
    echo          Run "run-app.bat setup" for the full log.
    echo.
)

set "LAUNCHED_ANY=0"

netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [INFO] Port 8000 is already listening ^(Backend at http://127.0.0.1:8000^). Skipping backend launch.
) else (
    echo [Launcher] Opening Backend window...
    start "Yashoda Backend (Port 8000)" cmd /k call "%~f0" backend
    set "LAUNCHED_ANY=1"
)

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [INFO] Port 3000 is already listening ^(Frontend at http://localhost:3000^). Skipping frontend launch.
) else (
    echo [Launcher] Opening Frontend window...
    start "Yashoda Frontend (Port 3000)" cmd /k call "%~f0" frontend
    set "LAUNCHED_ANY=1"
)

echo.
echo Services:
echo   Frontend : http://localhost:3000
echo   Backend  : http://127.0.0.1:8000/api/v1
echo   API Docs : http://127.0.0.1:8000/docs
echo   Health   : http://127.0.0.1:8000/api/v1/health/ready
echo.
echo Demo password for seeded accounts: Yashoda@2026
echo   e.g. owner@yashoda-demo.com / dealer@yashoda-demo.com / consumer@yashoda-demo.com
if "%LAUNCHED_ANY%"=="1" (
    echo.
    echo Close the opened Backend/Frontend windows or run "%~nx0 stop" to stop.
)
exit /b 0

:run_backend
call :resolve_python
if errorlevel 1 (
    echo [ERROR] Python 3.11+ was not found on PATH and backend\.venv does not exist.
    exit /b 1
)
call :require_backend_deps
if errorlevel 1 exit /b 1
if not exist "%BACKEND_DIR%\.env" (
    echo [WARNING] backend\.env not found. Copy .env.example to backend\.env if needed.
)
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [ERROR] Port 8000 is already in use. Stop the existing backend process first.
    exit /b 1
)
cd /d "%BACKEND_DIR%"
set "PYTHONPATH=%BACKEND_DIR%"
echo [Backend] Starting FastAPI on http://127.0.0.1:8000 ...
"%PY_EXE%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
exit /b %errorlevel%

:run_frontend
where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm.cmd was not found on PATH.
    exit /b 1
)
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [ERROR] Port 3000 is already in use. Stop the existing frontend process first.
    exit /b 1
)
cd /d "%FRONTEND_DIR%"
if not exist "%FRONTEND_DIR%\node_modules" (
    echo [Frontend] Installing npm dependencies...
    call npm.cmd install
    if errorlevel 1 exit /b 1
)
echo [Frontend] Starting Next.js dev server on http://localhost:3000 ...
call npm.cmd run dev
exit /b %errorlevel%

:run_setup
call :resolve_python
if errorlevel 1 (
    echo [ERROR] Python 3.11+ was not found on PATH and backend\.venv does not exist.
    exit /b 1
)
call :require_postgres
if errorlevel 1 exit /b 1
cd /d "%BACKEND_DIR%"
set "PYTHONPATH=%BACKEND_DIR%"
echo [Setup] Running Alembic migrations...
"%PY_EXE%" -m alembic upgrade head
if errorlevel 1 exit /b 1
echo [Setup] Seeding roles...
"%PY_EXE%" scripts\seed_roles.py
if errorlevel 1 exit /b 1
echo [Setup] Seeding catalog...
"%PY_EXE%" scripts\seed_catalog.py
if errorlevel 1 exit /b 1
echo [Setup] Seeding warehouses...
"%PY_EXE%" scripts\seed_inventory.py
if errorlevel 1 exit /b 1
echo [Setup] Seeding demo users...
"%PY_EXE%" scripts\seed_demo_users.py
if errorlevel 1 exit /b 1
if not exist "%FRONTEND_DIR%\node_modules" (
    where npm.cmd >nul 2>nul
    if errorlevel 1 (
        echo [WARNING] npm.cmd not found; skipped frontend npm install.
    ) else (
        cd /d "%FRONTEND_DIR%"
        echo [Setup] Installing frontend npm dependencies...
        call npm.cmd install
        if errorlevel 1 exit /b 1
    )
)
echo [Setup] Completed.
exit /b 0

:run_setup_full
call :run_setup
if errorlevel 1 exit /b 1
cd /d "%BACKEND_DIR%"
set "PYTHONPATH=%BACKEND_DIR%"
echo [Setup] Importing full synthetic dataset package...
"%PY_EXE%" scripts\import_synthetic_data.py --package "..\docs\synthetic-data"
if errorlevel 1 exit /b 1
echo [Setup] Full synthetic dataset import completed.
exit /b 0

:run_status
echo === Service Port Status ===
netstat -ano | findstr ":5432 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo   PostgreSQL ^(5432^) : LISTENING
) else (
    echo   PostgreSQL ^(5432^) : NOT LISTENING
)
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo   Backend    ^(8000^) : LISTENING ^(http://127.0.0.1:8000^)
) else (
    echo   Backend    ^(8000^) : NOT LISTENING
)
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo   Frontend   ^(3000^) : LISTENING ^(http://localhost:3000^)
) else (
    echo   Frontend   ^(3000^) : NOT LISTENING
)
echo.
echo === Application Health ===
call :probe_health
if errorlevel 1 (
    echo   Backend API : NOT RESPONDING ^(is the backend running?^)
) else (
    echo   Backend API : READY ^(http://127.0.0.1:8000/api/v1/health/ready^)
)
call :probe_frontend
if errorlevel 1 (
    echo   Storefront  : NOT RESPONDING ^(is the frontend running?^)
) else (
    echo   Storefront  : OK ^(http://localhost:3000^)
)
exit /b 0

:run_stop
rem The port owner is not enough: "next dev" supervises the server process and
rem respawns it the moment it is killed. The whole launch stack has to go.
call :stop_stack
if errorlevel 1 (
    call :stop_port 8000 Backend
    call :stop_port 3000 Frontend
)
echo.
call :run_status
exit /b 0

:run_restart
echo [Restart] Stopping running services...
call :run_stop
echo.
call :run_all
exit /b 0

:stop_stack
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'SilentlyContinue'; $self = $PID; $parent = (Get-CimInstance Win32_Process -Filter ('ProcessId=' + $self)).ParentProcessId; $patterns = @('run-app.bat frontend','run-app.bat backend','npm-cli.js','next dev','start-server','uvicorn app.main'); $targets = @(); foreach ($proc in (Get-CimInstance Win32_Process)) { if ($proc.ProcessId -eq $self -or $proc.ProcessId -eq $parent) { continue }; $cmd = $proc.CommandLine; if (-not $cmd) { continue }; foreach ($pat in $patterns) { if ($cmd -like ('*' + $pat + '*')) { $targets += $proc.ProcessId; break } } }; if (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue) { foreach ($port in @(8000, 3000)) { foreach ($conn in (Get-NetTCPConnection -LocalPort $port -State Listen)) { $targets += $conn.OwningProcess } } }; $targets = $targets | Sort-Object -Unique; if (-not $targets) { Write-Output '[Stop] No SpiceChain processes found.'; exit 0 }; foreach ($target in $targets) { if ($target -eq $self -or $target -eq $parent) { continue }; $info = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $target); if ($info) { Write-Output ('[Stop] Stopping ' + $info.Name + ' (PID ' + $target + ') ...'); & taskkill /PID $target /T /F | Out-Null } }" 2>nul
if errorlevel 1 exit /b 1
exit /b 0

:stop_port
set "STOPPED=0"
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":%~1 " ^| findstr "LISTENING"') do (
    echo [Stop] Stopping %~2 process PID %%P on port %~1...
    taskkill /PID %%P /T /F >nul 2>nul
    set "STOPPED=1"
)
if "%STOPPED%"=="0" echo [Stop] No process listening on port %~1 ^(%~2^).
exit /b 0

rem ---------------------------------------------------------------------------
rem  Helpers
rem ---------------------------------------------------------------------------

:resolve_python
set "PY_EXE="
if exist "%BACKEND_DIR%\.venv\Scripts\python.exe" (
    set "PY_EXE=%BACKEND_DIR%\.venv\Scripts\python.exe"
) else (
    where python >nul 2>nul
    if not errorlevel 1 set "PY_EXE=python"
)
if "%PY_EXE%"=="" exit /b 1
"%PY_EXE%" --version >nul 2>nul
if errorlevel 1 exit /b 1
exit /b 0

:require_postgres
netstat -ano | findstr ":5432 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 exit /b 0
echo [ERROR] PostgreSQL is not listening on port 5432.
echo         Start it with: net start postgresql-x64-18
echo         or start the Docker database: docker compose up -d db
exit /b 1

:require_backend_deps
"%PY_EXE%" -c "import fastapi, uvicorn, sqlalchemy" >nul 2>nul
if not errorlevel 1 exit /b 0
echo [ERROR] The backend packages are missing for %PY_EXE%.
echo         Run: run-app.bat setup
exit /b 1

:require_frontend_deps
if exist "%FRONTEND_DIR%\node_modules\next\package.json" exit /b 0
echo [ERROR] The frontend packages are not installed ^(frontend\node_modules is missing^).
echo         Run: run-app.bat setup
exit /b 1

:ensure_schema
rem Apply pending migrations so "all" works on a fresh clone.
cd /d "%BACKEND_DIR%"
set "PYTHONPATH=%BACKEND_DIR%"
set "CURRENT_REV="
set "HEAD_REV="
for /f "usebackq tokens=1 delims=" %%R in (`"%PY_EXE%" -m alembic current 2^>nul`) do set "CURRENT_REV=%%R"
for /f "usebackq tokens=1 delims=" %%R in (`"%PY_EXE%" -m alembic heads 2^>nul`) do set "HEAD_REV=%%R"
if "%CURRENT_REV%"=="" (
    echo [Setup] No migration history found - applying all migrations...
    "%PY_EXE%" -m alembic upgrade head
    if errorlevel 1 exit /b 1
    exit /b 0
)
if "%CURRENT_REV%"=="%HEAD_REV%" exit /b 0
echo [Setup] Applying pending migrations ^(%CURRENT_REV% -^> %HEAD_REV%)...
"%PY_EXE%" -m alembic upgrade head
if errorlevel 1 exit /b 1
exit /b 0

:ensure_seed
rem Seed only when the roles table is empty, so "all" stays quick.
cd /d "%BACKEND_DIR%"
set "PYTHONPATH=%BACKEND_DIR%"
"%PY_EXE%" -c "import sys; from sqlalchemy import create_engine, text; from app.core.config import get_settings; conn = create_engine(get_settings().database_url).connect(); count = conn.execute(text('select count(*) from roles')).scalar(); conn.close(); sys.exit(0 if count else 1)" >nul 2>nul
if not errorlevel 1 exit /b 0
echo [Setup] Empty database detected - seeding roles, catalogue, warehouses and demo users...
"%PY_EXE%" scripts\seed_roles.py >nul
if errorlevel 1 exit /b 1
"%PY_EXE%" scripts\seed_catalog.py >nul
if errorlevel 1 exit /b 1
"%PY_EXE%" scripts\seed_inventory.py >nul
if errorlevel 1 exit /b 1
"%PY_EXE%" scripts\seed_demo_users.py >nul
if errorlevel 1 exit /b 1
echo [Setup] Seeding complete.
exit /b 0

:probe_health
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/v1/health/ready' -TimeoutSec 8).StatusCode | Out-Null } catch { exit 1 }" >nul 2>nul
exit /b %errorlevel%

:probe_frontend
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000' -TimeoutSec 15).StatusCode | Out-Null } catch { exit 1 }" >nul 2>nul
exit /b %errorlevel%

:usage
echo Usage: %~nx0 [command]
echo.
echo Commands:
echo   ^(none^) / all  Prepare the database, then launch Backend and Frontend
echo   backend       Run FastAPI backend in this terminal ^(port 8000^)
echo   frontend      Run Next.js frontend in this terminal ^(port 3000^)
echo   setup         Run migrations, core seeds, and frontend npm install
echo   setup-full    Run setup + import docs\synthetic-data package
echo   status        Check ports 5432 ^(PostgreSQL^), 8000 ^(Backend^), 3000 ^(Frontend^) and the health endpoint
echo   stop          Stop processes listening on ports 8000 and 3000
echo   restart       Stop the running services and start them again
echo   help          Show this help message
echo.
echo Demo accounts use the password Yashoda@2026
exit /b 0
