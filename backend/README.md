# Backend: the academics app's server (Supabase)

Setup and every step for the office PC: **[SETUP_ACADEMICS.md](SETUP_ACADEMICS.md)**.

| File | What it is |
|---|---|
| `supabase/academics_schema.sql` | tables, security rules and server functions. Paste it into Supabase's SQL Editor and Run; safe to run again after an update (then run `notify pgrst, 'reload schema';`) |
| `admin/academics_admin.py` | office tool (secret key in `admin/.env`, never in the app): `check`, `make-admin`, `sync-logins`, `reset`, `backup` |
| `admin/.env.example` | copy to `admin/.env` and fill in; `.env` never goes in git |
| `test/run_academics_tests.ps1` | security tests on a throwaway local PostgreSQL (`D:\DevTools\pgsql`); must print ALL ACADEMICS TESTS PASSED |
| `localtest/` | a local stand-in for Supabase to try live mode on this PC, and the 5,000-student load test (see its README) |

The first prototype (student portal) and its server files were removed on 3 Dec 2026; they are in the Recycle Bin and in the git history.
