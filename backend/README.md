# Student Portal backend (Supabase) setup

Phase 1: real logins, real data, and teacher uploads that reach every student's phone.

```
backend/
  supabase/schema.sql    tables, security rules, marking functions (run once)
  supabase/seed.sql      subjects + a demo class, timetable and two tests (optional)
  supabase/functions/admin-users/index.ts   server function behind the admin's login management
  admin/admin_tool.py    office tool: create classes, students, teachers, timetables; reset passwords
  admin/*_example.csv    CSV layouts for the office tool
  test/run_tests.ps1     runs the security tests on a local PostgreSQL (D:\DevTools\pgsql)
```

## 1. Database (one time, about 5 minutes)
1. Supabase dashboard → **SQL Editor** → **New query**. Paste all of `supabase/schema.sql` → **Run**. It should say "Success".
2. Optional demo data: new query, paste `supabase/seed.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email**: keep Email enabled, and turn **off** "Allow new users to sign up".
   Accounts are created only by the admin (in the app) or the office tool.
4. **Admin server function** (lets the admin create logins, reset passwords and deactivate accounts from the app):
   **Edge Functions → Deploy a new function → Via Editor**, name it `admin-users`, paste
   `supabase/functions/admin-users/index.ts`, **Deploy**. Keep "Verify JWT" on.
   Then **Edge Functions → Secrets**: add `LOGIN_EMAIL_DOMAIN` with the same value as in the app's `CONFIG`.
5. Create the first admin with the office tool: put a row with role `admin` in `teachers.csv` and run
   `python admin_tool.py teachers teachers.csv`. From then on the admin manages everyone in the app.

Re-running `schema.sql` on an existing project is safe; it adds what is missing (v2 adds the admin features).

## 2. Office tool (on the office PC, needs Python)
1. Copy `admin/.env.example` to `admin/.env` and fill in:
   - `SUPABASE_URL`: Project Settings → API → Project URL
   - `SUPABASE_SECRET_KEY`: the **secret** (or `service_role`) key. **Never share it or put it in the app.**
2. In the `admin` folder:
   ```
   python admin_tool.py check
   python admin_tool.py classes   classes.csv
   python admin_tool.py batches   batches.csv
   python admin_tool.py teachers  teachers.csv
   python admin_tool.py students  students.csv
   python admin_tool.py timetable timetable.csv
   ```
   Save each sheet from Excel as **CSV UTF-8**. Copy the column layouts from the `*_example.csv` files.
   Re-running a file is safe: existing accounts are updated, and passwords are left alone.
3. Forgotten password: `python admin_tool.py reset-password STU26012` prints a temporary one.

## 3. App
At the top of the script in `student_portal.html`, fill in:
```js
supabaseUrl: "https://<your-project>.supabase.co",
supabaseKey: "<anon public key>",          // Project Settings → API. Safe to ship.
loginEmailDomain: "students.example.com",  // same as LOGIN_EMAIL_DOMAIN in admin/.env
```
Then rebuild the phone versions:
`powershell -ExecutionPolicy Bypass -File android/build_apk.ps1` and `python iphone/make_web.py`.
With `supabaseUrl` empty, the app runs in demo mode with sample data.

## 4. How it works day to day
- **Student first login:** Student ID + date of birth (DDMMYYYY). They must choose their own password straight away.
- **Teacher:** Answer keys → **New test** → add or upload the key → **Publish to students** when the test is over.
  Test results → upload the online test's sheet → check → Save → **Publish to students**.
- Students see nothing for a test until it is published. Changing the key or the marking scheme re-marks everyone automatically on the server.
- Every save, publish and reset is recorded in `audit_log`, which only admins can read.
- **Batches and exams:** a class has batches; each student is in one batch. An exam is **Online**, **OMR** or **Written**, and is set for all batches of its class (one combined rank list plus a rank inside each batch) or for chosen batches only. Moving a student to another batch (edit form, or a new `batch_id` in `students.csv`) is recorded in `batch_history`; their old results stay visible to them. A batch can have its own timetable rows (`batch_id` in `timetable.csv`).
- **Admin** (Teacher / Admin login with an admin account):
  - **Students:** add one, or import an Excel/CSV sheet; edit class, roll and attendance; reset a password (shown once); deactivate a leaver (data kept, sign-in blocked).
  - **Teachers:** add teachers or admins (temporary password shown once), tick the classes each teacher manages.
  - **Student data:** pick one student and type their attendance and marks for written tests, or upload a whole class's marks sheet for a test. Blank = did not write.
  - **Settings:** decide whether teachers may publish themselves or only the admin may; add classes; see recent activity.

## Security summary (tested by `test/run_tests.ps1`)
- A student can read only their own profile, results and answers, and only after publishing. They see their own class's tests, published keys and timetable.
- A teacher can read and change only the classes assigned to them in `teacher_classes`. An admin can do everything.
- Answer keys and results change only through checked server functions. The app cannot write those tables directly.
- Logged-out visitors (anon key) can read nothing.
