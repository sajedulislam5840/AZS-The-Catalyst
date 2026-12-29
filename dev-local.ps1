# Run from PowerShell with .\dev-local.ps1. Ctrl+C stops both servers.
$ErrorActionPreference = 'Stop'
$api = Join-Path $PSScriptRoot 'backend'
$web = Join-Path $PSScriptRoot 'frontend'
$python = Join-Path $api '.venv\Scripts\python.exe'
$next = Join-Path $web 'node_modules\next\dist\bin\next'
if (!(Test-Path $python) -or !(Test-Path $next)) { throw 'Install backend and frontend dependencies first.' }
if ($env:DATABASE_URL -or !(Select-String -Quiet -LiteralPath "$PSScriptRoot\.env" -Pattern '^DATABASE_URL=sqlite\+aiosqlite:///\./\.venv/azs-local\.db$')) {
    throw 'Use the local SQLite .env and unset any shell DATABASE_URL before starting.'
}
$server = Start-Process -FilePath $python -ArgumentList '-m uvicorn app.main:app --host 127.0.0.1 --port 8000 --env-file ../.env' -WorkingDirectory $api -WindowStyle Hidden -PassThru
Push-Location $web
try {
    for ($i=0; $i -lt 60; $i++) {
        if ($server.HasExited) { throw 'Local API stopped. Check backend errors above.' }
        try { Invoke-RestMethod http://127.0.0.1:8000/health -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
    }
    if ($i -eq 60) { throw 'API startup timed out.' }
    node $next dev --hostname 127.0.0.1 --port 3017
} finally {
    Pop-Location
    if (!$server.HasExited) { $server.Kill() }
}
