# Starts a LOCAL test server that behaves like the institute's Supabase project, on this PC only:
#   PostgreSQL on port 5546 (data kept in backend\localtest\pgdata between runs) with academics_schema.sql applied,
#   and local_supabase.py on http://localhost:54321 (sign-in, data, functions).
# Open app\academics_app_local.html through the "portal" preview (http://localhost:8765/app/academics_app_local.html).
# Stop with Ctrl+C, then run stop_local.ps1 to stop the database. reset_local.ps1 wipes the test data.
$ErrorActionPreference = 'Stop'
$pg   = 'D:\DevTools\pgsql\bin'
$here = $PSScriptRoot
$data = Join-Path $here 'pgdata'
$port = 5546
$env:PGCLIENTENCODING = 'UTF8'
$env:PGOPTIONS = '-c client_min_messages=warning'
$psql = @('-h','localhost','-p',$port,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-q','-X')
$fresh = $false
if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
    & "$pg\initdb.exe" -D $data -U postgres -A trust -E UTF8 --locale=C *> $null
    $fresh = $true
}
& "$pg\pg_isready.exe" -h localhost -p $port -q
if ($LASTEXITCODE -ne 0) {
    Start-Process -FilePath "$pg\pg_ctl.exe" -ArgumentList @('-D', "`"$data`"", '-o', "`"-p $port -c listen_addresses=localhost`"", '-l', "`"$data\log.txt`"", 'start') -WindowStyle Hidden
    $ready = $false
    for ($i = 0; $i -lt 60 -and -not $ready; $i++) { & "$pg\pg_isready.exe" -h localhost -p $port -q; if ($LASTEXITCODE -eq 0) { $ready = $true } else { Start-Sleep -Milliseconds 500 } }
    if (-not $ready) { throw "PostgreSQL did not start; see $data\log.txt" }
}
if ($fresh) {
    & "$pg\psql.exe" @psql -f "$here\..\test\auth_stub.sql"; if ($LASTEXITCODE) { throw 'auth stub failed' }
}
& "$pg\psql.exe" @psql -f "$here\auth_local.sql";                     if ($LASTEXITCODE) { throw 'auth_local.sql failed' }
& "$pg\psql.exe" @psql -f "$here\..\supabase\academics_schema.sql";   if ($LASTEXITCODE) { throw 'academics_schema.sql failed' }
Write-Host 'Database ready (port 5546). Starting the local API on http://localhost:54321 ...'
python "$here\local_supabase.py"
