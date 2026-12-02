# Wipes the local test database (only backend\localtest\pgdata, the local test copy). The next start_local.ps1 begins empty.
$here = $PSScriptRoot
& "$here\stop_local.ps1" 2>$null
Remove-Item (Join-Path $here 'pgdata') -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'Local test data removed.'
