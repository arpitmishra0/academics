# Local test server (this PC only, no Supabase account)

Runs the app's **live mode** against a local copy of the server: the real `academics_schema.sql` and security rules on the
PostgreSQL in `D:\DevTools\pgsql`, plus `local_supabase.py`, which answers the app and the office tool the way Supabase does.
Nothing is downloaded or installed; the data stays in `backend\localtest\pgdata`.

## Start
1. Start the server (keep the window open):
   ```
   powershell -ExecutionPolicy Bypass -File backend\localtest\start_local.ps1
   ```
2. Make the local copy of the app (after every `python build_app.py`):
   ```
   python backend\localtest\make_local_page.py
   ```
3. Serve the folder and open the app:
   ```
   python -m http.server 8765
   ```
   then open http://localhost:8765/app/academics_app_local.html

## Logins (local test values only)
| Login | Password | Notes |
|---|---|---|
| ADM001 | LocalAdmin2026 | Super Admin (asked to choose a new password at first sign-in) |
| CA001 | LocalCentre2026 | Centre Admin, Alkapuri only |
| Students | date of birth DDMMYYYY | after `sync-logins` (demo data) |
| Teachers, parents | LocalTeach2026 / LocalParent2026 | set with `reset` after `sync-logins` |

The office tool uses the local settings file:
```
$env:ACADEMICS_ENV = "backend\localtest\local.env"
python backend\admin\academics_admin.py sync-logins
```

## Load test: 5,000 students (local only)
1. `python backend\localtest\make_load_test.py` makes `loadtest_5000.xlsx` (100 batches, about 5,000 made-up students).
2. Sign in to the local app as ADM001 and import it on the Data tab; upload and publish a timetable.
3. `psql -h localhost -p 5546 -U postgres -d postgres -f backend\localtest\load_test_term.sql` adds 16 weeks of
   attendance and 36 tests of marks. `load_test_logins.sql` makes LT-TEACHER / LT-STUDENT / LT-PARENT (password LoadTest2026).
4. `python backend\localtest\measure_load.py` prints what each role downloads (`--old` = the way the app loaded before
   2 Dec 2026). `time_queries.sql` times the biggest reads in the database as each role.

Result on 2 Dec 2026 (5,012 students, 17,920 lectures of attendance, 168,432 marks): student 12 KB, parent 11 KB,
teacher 43 KB, Super Admin 653 KB per open (compressed); every screen under 0.35 s; marks read in 0.02 s
(was 187 s before the security rules were rewritten in their fast form).

Re-run on 5 Dec 2026 with alternate days (MWF / TTS, 840 lectures a week, tests on Sundays; 13,440 lectures of
attendance, 168,432 marks): student 12 KB, parent 10 KB, teacher 45 KB, Centre Admin 220 KB, Super Admin 669 KB per
open; every screen under 0.2 s; slowest database read 0.06 s; about 3.1 GB a month for 5,000 learners.
Fixed: saving an import deleted old rows one request at a time (5,012 students = about 30 minutes); it now deletes
100 per request, skips rows the server removes with their student/parent/exam, and saves big edits 500 rows a request
(import save now 27 s).

## Stop / wipe
- `Ctrl+C` in the server window, then `backend\localtest\stop_local.ps1` (stops the database, keeps the data).
- `backend\localtest\reset_local.ps1` wipes the local test data. The next start begins empty.

These keys and passwords are fixed **local test values**. The real Supabase project uses its own keys (SETUP_ACADEMICS.md).
