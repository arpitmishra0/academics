# Runs schema.sql + seed.sql + rls_test.sql on a throwaway local PostgreSQL.
# Needs PostgreSQL binaries in D:\DevTools\pgsql. Nothing is installed as a service.
$ErrorActionPreference = 'Stop'
$pg   = 'D:\DevTools\pgsql\bin'
$data = Join-Path $env:TEMP 'studentportal_pgtest'
$port = 5544
$here = $PSScriptRoot
if (Test-Path $data) { Remove-Item $data -Recurse -Force }
& "$pg\initdb.exe" -D $data -U postgres -A trust -E UTF8 --locale=C *> $null
# Start detached (pg_ctl keeps console handles open, which would hang a pipeline)
Start-Process -FilePath "$pg\pg_ctl.exe" -ArgumentList @('-D', "`"$data`"", '-o', "`"-p $port`"", '-l', "`"$data\log.txt`"", 'start') -WindowStyle Hidden
$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
    & "$pg\pg_isready.exe" -h localhost -p $port -q
    if ($LASTEXITCODE -eq 0) { $ready = $true } else { Start-Sleep -Milliseconds 500 }
}
if (-not $ready) { throw "PostgreSQL did not start; see $data\log.txt" }
try {
    $env:PGCLIENTENCODING = 'UTF8'
    $env:PGOPTIONS = '-c client_min_messages=warning'
    $psql = @('-h','localhost','-p',$port,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-q')
    & "$pg\psql.exe" @psql -f "$here\auth_stub.sql";                    if ($LASTEXITCODE) { throw 'auth stub failed' }
    & "$pg\psql.exe" @psql -f "$here\..\supabase\schema.sql";           if ($LASTEXITCODE) { throw 'schema.sql failed' }
    & "$pg\psql.exe" @psql -f "$here\..\supabase\schema.sql";           if ($LASTEXITCODE) { throw 'schema.sql re-run failed' }
    & "$pg\psql.exe" @psql -f "$here\..\supabase\seed.sql";             if ($LASTEXITCODE) { throw 'seed.sql failed' }
    & "$pg\psql.exe" @psql -f "$here\rls_test.sql";                     if ($LASTEXITCODE) { throw 'TESTS FAILED' }
}
finally {
    & "$pg\pg_ctl.exe" -D $data -m fast -w stop | Out-Null
    Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
}
