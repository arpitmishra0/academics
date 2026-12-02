# Putting the academics app on Supabase (free plan)

Step 1 of the low-cost plan. Takes about 30 minutes. Everything here is free.

## 1. Create the project (you, in the browser)
1. Go to supabase.com, sign up, and click **New project**.
   - Name: anything (for example `academics`).
   - Database password: make a long one and keep it safe (you rarely need it).
   - Region: **Mumbai (ap-south-1)**, closest to the centres.
   - Plan: **Free**.
2. **Authentication → Sign In / Providers → Email**: keep Email on, turn **off "Allow new users to sign up"**.
   Logins are only ever made by the office tool, never by people signing themselves up.
3. **SQL Editor → New query**: paste all of `backend/supabase/academics_schema.sql`, click **Run**.
   It should end with "Success". It is safe to run again later (after an update).
   Do not run the old `schema.sql` (student portal) in this project.

## 2. Keys
Supabase shows them under **Project Settings → API Keys** (and the URL under **Data API**).

| Key | Where it goes | Share it? |
|---|---|---|
| Project URL (`https://xxxx.supabase.co`) | the app's `CONFIG` and `.env` | yes, it is public |
| Publishable key (`sb_publishable_…`, or the legacy `anon` key) | the app's `CONFIG` | yes, it is public; the security rules protect the data |
| **Secret key** (`sb_secret_…`, or legacy `service_role`) | **only** `backend/admin/.env` on the office PC | **never**: not in the app, not in a chat, not in git |

## 3. The office tool
```
cd backend\admin
copy .env.example .env        (then open .env and fill in SUPABASE_URL and SUPABASE_SECRET_KEY)
python academics_admin.py check
python academics_admin.py make-admin ADM001 "Your name"
```
`make-admin` prints a temporary password for the Super Admin. Keep `LOGIN_EMAIL_DOMAIN` the same as `loginDomain` in the app.

## 4. Connect the app
In `app/academics_app.html`, near the top of the script:
```
const CONFIG={supabaseUrl:'https://xxxx.supabase.co',supabaseKey:'sb_publishable_…',loginDomain:'students.example.com'};
```
Empty values = demo mode (dummy data on one device). Filled = live mode.

## 5. First sign-in and logins
1. Open the app, **Teacher / admin** tab, sign in as ADM001 with the temporary password, then choose your own.
2. The database is empty: click **Load demo data** to try everything. For the real data, have the institute fill
   `templates/Institute_Data_Templates.xlsx`, then **Data tab → Institute workbook**: pick the file, fix any problem it lists
   (by sheet and row), tick "I understand" and press **Replace the data**. Then Timetable → Generate → check → Publish.
3. Make logins for everyone in the database:
   ```
   python academics_admin.py sync-logins
   ```
   It writes `logins_to_hand_out_<date>.csv` with the first passwords. Hand them out, then delete the file.
   - Students: roll number (ALK26-0001), first password = date of birth DDMMYYYY.
   - Teachers: TCH001, TCH002 … (from T1, T2 …), temporary password.
   - Parents: their 10-digit mobile number, temporary password. One login shows all their wards.
   Everyone is asked to choose their own password at the first sign-in.
4. Run `sync-logins` again whenever you add teachers, students or parents, and after every workbook import. After an
   import it also re-points a roll number's login to the new record (password back to the date of birth), keeps a parent's
   login on the same mobile, and switches off logins of people no longer in the data. If a teacher ID now belongs to a
   different person, run `reset TCH00n` for it.

## Every week
```
python academics_admin.py backup
```
The free plan has no automatic backups. This saves every table to `backend/admin/backups/`. Copy that folder somewhere safe
(a pen drive or Google Drive). A free project also pauses after 7 days with no use; daily use at a centre keeps it awake.

## Forgotten password
```
python academics_admin.py reset ALK26-0001
```
A student goes back to the date of birth; anyone else gets a new temporary password.

## After an app update
When the app gets new features (for example the 27 Nov 2026 update: publish, calendar, Today board, attendance, notices),
run `academics_schema.sql` again in the SQL Editor. It adds the new tables and rules and keeps all data.
**1 Dec 2026 update (new look and rules from the IIT Ashram demo): run it again.** It adds `requests`, `followups`
and `consents`, Late / Not attending in `my_attendance()`, and the visibility switches. Until then the office tool's
`check` reports the missing tables and the app cannot save requests, follow-ups or consent.

**2 Dec 2026 update (fast security rules for 5,000 students, att_summary): run it again**, then in a new query run
`notify pgrst, 'reload schema';` so Supabase sees the changes at once. Same rules as before (all tests pass), but
the old form read the marks one row at a time and would stop loading once a year of marks was in.

## What the server enforces (tested in `backend/test/run_academics_tests.ps1`)
- Visibility switches (Visibility & privacy page, `rules` → `vis`): parents get no marks, answers or statistics when
  "Parents see test marks" is off; `exam_stats` sends every total (for a rank) only when ranks are switched on, and the
  batch average / top-25% line only when the comparison is on; parents get no topics when that switch is off.
- Requests: a student or parent asks only for their own student, at that student's centre, as "waiting", and may only
  cancel it; the centre's admins decide. Follow-ups are admins only. Consent: each parent reads and changes their own.
- Timetable: everyone sees the published week; the draft and earlier versions are for admins only.
- Attendance: the teacher of the lecture (or its substitute) writes it, today or yesterday only; students and parents get
  only their own present/absent through `my_attendance()`, never who else was absent.
- One-day changes (substitute, cancel, online) and the calendar: admins of that centre; holidays only the Super Admin;
  a substitute can only accept or decline their own request.
- Posted notices: each person reads only the ones meant for them (everyone / teachers / students and parents, centre, batches).
- A teacher's own sick or emergency leave is recorded at once; every other reason waits for approval.
- Not signed in: nothing. A signed-in account without a login row: nothing.
- Students and parents: only their own (or their wards') record, batch, timetable and homework tracker; marks, answers and
  answer keys only after the result is published; averages, highest marks and rank come from the server without other
  students' names or marks. Never leave, leave reasons or teachers' unavailable times.
- Teachers: their own batches' students and exams; marks and topics only for the batch + subject assigned to them, and
  only before results are published; their own leave (ask and cancel, never approve).
- Centre Admin: only their centre (all centres while their login has no centre); cannot change travel times unless the
  Super Admin allows it. Super Admin: everything, plus the audit log of every change.
