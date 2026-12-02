# Stops the local test database (the data stays in backend\localtest\pgdata).
$data = Join-Path $PSScriptRoot 'pgdata'
& 'D:\DevTools\pgsql\bin\pg_ctl.exe' -D $data -m fast -w stop
