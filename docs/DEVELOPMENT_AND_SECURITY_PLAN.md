# Student Progress Portal: Development & Security Plan

12 Nov 2026 · Arpit Mishra

> Offline copy of the shared doc. The live version, with the architecture and roadmap diagrams, is at
> https://claude.ai/artifact/SsiwiP7CECcxc6WuCB147E (export it from there as Word or PDF).

## Summary

The Student Progress Portal is a working prototype on web, Android and iPhone. Its secure backend is built and tested locally, and goes live as soon as the institute's Supabase project is connected. Students see their own marks, timetable, progress, results and test answer keys with solutions. Teachers upload answer keys and online-test result sheets, and the server marks them.

| Part | Status as of 12 Nov 2026 | Where |
| --- | --- | --- |
| App screens (student + teacher) | Done, demo data | `student_portal.html` |
| Android app | Demo APK v1.3 built and signed | `android/StudentPortal-demo.apk` |
| iPhone app | Home-screen web app built; needs an HTTPS host | `iphone/StudentPortal-iphone-web.zip` |
| Database + security rules | Written; all local security tests pass | `backend/supabase/` |
| Office account tool | Written; runs once keys are added | `backend/admin/` |
| Live connection | Waiting for Supabase Project URL + anon key | `CONFIG` block in the app |
| Pilot with one class | Not started | Phase 4 |

## What has been built

One app file serves every platform. It runs in **demo mode** (sample data, changes kept on the device) until the server address is filled in, then switches to **live mode** (real logins, data from the server).

**For students** (sign in with Student ID + password; first password = date of birth, changed on first login in live mode)

| Screen | What it shows |
| --- | --- |
| Overview | Latest score and change, class rank, attendance vs the 75% board rule, next test, today's periods, subject bars vs class average |
| Marks | Every test × subject with CBSE 8-point grades (A1–E) and totals |
| Timetable | Weekly grid, today highlighted |
| Progress | Percentage trend vs class average, rank movement, per-subject trend |
| Results | Per test: total, %, grade, rank out of class, pass / needs re-test, subject breakdown |
| Answer key & solutions | Correct option, the student's own pick (✓/✗), marks per question, step-by-step solution, "wrong / skipped only" filter |

**For teachers** (Teacher login)

| Screen | What it does |
| --- | --- |
| Answer keys | Create a test (live), add / edit / delete questions, upload a key from CSV or Excel with a check screen, publish or hide the key |
| Test results | Upload the online test's result sheet (CSV or Excel). The app finds the student and question columns itself (fixable with 4 dropdowns), reads A–D, 1–4 or option text, flags unmatched or unreadable rows, applies the marking scheme (default +4 / −1 / 0), shows the class rank list, then publish or hide |

**Versions delivered**

| Version | Date | What changed |
| --- | --- | --- |
| APK 1.3 / web v8 / iPhone v4 | 12 Nov 2026 | Live mode (Supabase), forced password change, publish controls, empty-state screens |
| APK 1.2 / iPhone v3 | 12 Nov 2026 | Online-test result sheet import with automatic marking |
| APK 1.1 / iPhone v2 | 12 Nov 2026 | Teacher login, answer-key editor and CSV/Excel upload |
| APK 1.0 / iPhone v1 | 12 Nov 2026 | First demo: six student screens, student login, IIT Ashram colour theme, phone layout fixes |

## Architecture

One HTML file is the whole app. Android, iPhone and the web all show that same page, so a change is made once and rebuilt into each form. In live mode the page talks only to Supabase over HTTPS, and the database decides what each signed-in person may read or write.

```
 student_portal.html  (demo or live, set in CONFIG)
 ├─ Android app   : APK, a WebView shell that opens the page
 ├─ iPhone app    : home-screen web app in Safari, works offline
 └─ Web browser   : same page on any computer or phone
          │  HTTPS: public key + the user's own sign-in token
          ▼
 Supabase, South Asia (Mumbai), daily backups
 ├─ Auth               : logins, 1-hour tokens, rate limits, no sign-up
 ├─ Database + RLS     : 12 tables; every row checked against the asker
 └─ Server functions   : only writers of keys and results; marking, audit
          ▲                                   ▲ (same schema.sql)
          │ HTTPS: secret key, office PC only  │
 Office PC: admin_tool.py              Local test copy: PostgreSQL 16
 (accounts, classes, timetables)       (run_tests.ps1 checks every rule)
```

The app holds only the public key; the secret key exists only on the office PC. The local PostgreSQL copy runs the same `schema.sql` to test every rule before a change reaches the real project.

## Data model

Twelve tables in Supabase (PostgreSQL), defined in `backend/supabase/schema.sql`. Results and class statistics are never typed in; the server calculates them from answers and the key.

| Table | Holds | Who can read | Who can change |
| --- | --- | --- | --- |
| `profiles` | Login ID, name, role (student / teacher / admin), must-change-password flag | Self; teachers for their class's students; admin | Office tool only |
| `students` | Class, roll number, attendance % | Self; their teachers; admin | Office tool only |
| `classes`, `subjects` | Class names and session; subject list and order | Any signed-in user | Admin, office tool |
| `teacher_classes` | Which teacher manages which class | Self; admin | Office tool only |
| `tests` | Name, date, class, marking scheme, key published?, results published? | Own class (students); managing teachers | Managing teachers |
| `questions` | Answer key: subject, question, 4 options, correct option, solution steps | Managing teachers; students only after the key is published | `save_key` function only |
| `responses` | Each row of the uploaded result sheet: student (or none), label, chosen options | Managing teachers; a student's own row after publishing | `save_results` function only |
| `results` | Calculated per row: total, marks by subject, correct / wrong / skipped, rank | Managing teachers; a student's own row after publishing | Server marking only |
| `test_stats` | Class size, maximum, average, top score, per-subject max and average | Managing teachers; the class after publishing | Server marking only |
| `timetable` | Class, day, period, start, end, subject | Own class; managing teachers | Managing teachers, office tool |
| `audit_log` | Who did what, when (key saves, uploads, publishing, scheme changes) | Admin only | Server functions only |

## Security design

Security is enforced by the database, not the app. Even a modified app or a direct API call cannot read another student's data or change marks. The data is minors' academic records, so the design follows three rules: least privilege, nothing visible until published, and every change recorded.

### Threats and controls

| Threat | Example | Control | Status |
| --- | --- | --- | --- |
| Student reads another student's marks | Changes a request to ask for all results | Row Level Security: results, answers and stats rows are returned only for `auth.uid()` and only after publishing | Built, tested |
| Answer key leaks before the test ends | Student opens the key early | Questions are readable by students only when `key_published` is on | Built, tested |
| Teacher edits another class | Uploads results to a test they don't teach | `can_manage()` check in every policy and server function; refused with a permission error | Built, tested |
| Marks altered without trace | Someone edits a total | Results tables have no write policy; only server marking writes them; every save is in `audit_log` | Built, tested |
| Anonymous access | Someone with the public anon key | All table access revoked from `anon`; self sign-up turned off | Built, tested; sign-up switch is a setup step |
| Guessed first password | Date of birth is known to classmates | Forced password change at first login; Supabase Auth rate limits; DOB-like passwords rejected | Built |
| Stolen teacher / admin account | Phishing | Two-factor (TOTP) for teachers and admins; strong passwords | Planned, Phase 3 |
| Secret key leaked | Key pasted in chat or committed | Secret key lives only in `backend/admin/.env` on the office PC (git-ignored), never in the app; rotate at once if exposed | Built; rotation is a procedure |
| Malicious text in an upload | A CSV cell containing HTML or script | All text is escaped before display; uploads are parsed as data only | Built |
| Library or CDN tampering | Altered sign-in library | Version pinned (supabase-js 2.45.4); bundle it inside the app with an integrity hash | Pinned; bundling planned, Phase 2 |
| Lost or shared phone | Sibling opens the app | Session ends when the app closes unless "Keep me signed in"; 1-hour tokens; admin can revoke sessions | Built; revoke procedure Phase 3 |
| Data loss | Accidental delete, outage | Daily backups (Supabase Pro), weekly CSV export, delete actions confirmed in the app | Planned, before go-live |

### Authentication

- Each person has one account created by the office tool, never by self sign-up. Student ID `STU26012` maps to an internal email `stu26012@<login domain>`, so nobody needs a real email address.
- First password = date of birth (DDMMYYYY). The app blocks everything until the student sets their own password of at least 8 characters that isn't date-shaped.
- Teachers and admins get strong first passwords from the office, and will get two-factor sign-in in Phase 3.
- Forgotten passwords: the office resets them with `admin_tool.py reset-password`, which forces another change at next login.

### Authorisation (who sees what)

- **Student:** own profile, own class's tests and timetable, published answer keys, and their own result, answers and class statistics only after publishing.
- **Teacher:** only the classes listed for them in `teacher_classes`. They create tests and save keys and results for those classes, and publish or hide them.
- **Admin:** everything, including the audit log.
- Keys and results change only through six server functions (`save_key`, `save_results`, `set_scheme`, `clear_results`, `set_publish`, `password_changed`). Each one checks permission before doing anything and writes to the audit log.
- Marking runs on the server (`remark`), so changing the key or the scheme re-marks everyone consistently.

### Secrets and keys

| Key | Where it may live | Never |
| --- | --- | --- |
| Supabase anon / publishable key | Inside the app (`CONFIG`) | Relied on for protection: it is public by design, so the database rules do the protecting |
| Supabase secret / service_role key | `backend/admin/.env` on the office PC | In the app, chat, email, or any shared folder |
| Database password | Supabase dashboard / password manager | Anywhere else |
| Android signing key | Offline copy + password manager | Lost (updates become impossible) or shared |

### Privacy and the DPDP Act 2023

- Most students are under 18. Processing their data needs **verifiable parental consent**: add a consent clause and signature to the admission form before go-live.
- Data minimisation: only name, ID, class, roll number, attendance, marks and test answers are stored. No phone numbers, addresses, photos or Aadhaar.
- Data stays in India: Supabase region South Asia (Mumbai).
- Retention: delete or anonymise a batch's records a set time after they leave. The period is an open decision.
- Name a grievance contact (person + email) and publish it in the app.
- No tracking, analytics or advertising code in the app.

## Development log

All of this was done on 12 Nov 2026. Newest first.

| Step | What was done | Decision or result |
| --- | --- | --- |
| 18 | Batches and exam types (17 Nov 2026): class → batches, one batch per student with promotion history, exams Online / OMR / Written for all batches or chosen batches, batch rank, batch timetables, new Exams page | Database rules tested (batch-only exams hidden from other batches, promoted students keep old results). APK 1.6 |
| 17 | Low-fi wireframes for Meeting 2 (17 Nov 2026), from the IIT Ashram proposal deck: ops board, timetable, notices, student 360, test analysis, exam setup, CRM, teacher day, attendance, parent | No card images: every stakeholder reads updates in the app |
| 16 | Admin panel (14 Nov 2026): manage student and teacher logins, edit one student's attendance and marks, class marks-sheet upload, "only admin publishes" setting, activity log. Server: `admin-users` Edge Function + admin-only database functions | Database rules re-tested: all pass, including the new admin checks. Edge Function written but not yet run on a real project. APK 1.5 |
| 15 | Fixed APK "Webpage not available" (14 Nov 2026); added no-internet / server-down banner on the login page and the app's own error screen | Cause: the Android packaging tool stored the page as `assets/www\index.html` on Windows. Build script now checks entry names. APK 1.4 |
| 14 | Project moved to `D:\Live_Profile\Downloads\student` | All files kept together, including the Android signing key |
| 13 | Rebuilt APK 1.3 and iPhone v4 with the latest code | All three versions match |
| 12 | App live mode: Supabase sign-in, data loading, forced password change, teacher publish / new test, friendly errors | Demo mode re-tested in full; live mode smoke-tested against a dummy server |
| 11 | Office tool `admin_tool.py` + CSV templates | Uses only Python's standard library; secret key read from `.env` |
| 10 | Database schema, security rules, server marking, local test suite | PostgreSQL 16 test copy at `D:\DevTools\pgsql`; all security tests pass |
| 9 | Backend choice | Supabase, Mumbai region: managed database + logins, no server to maintain, SQL suits ranks and averages |
| 8 | Online-test result sheet import | Flexible column detection chosen over waiting for a sample export |
| 7 | Teacher login + answer-key editor + CSV/Excel upload | Changes stored per device until the backend exists |
| 6 | iPhone home-screen web app (offline, icon, full screen) | No Mac or Apple Developer account, so App Store deferred |
| 5 | Phone layout fixes (chart, tables, header) | Applied to all versions |
| 4 | Android APK (WebView wrapper) | Built without Android Studio: JDK 17 + SDK tools in `D:\AndroidTools` |
| 3 | Per-student login | Student ID + date-of-birth password, 5-try lockout (demo) |
| 2 | Theme from iitashram.com | Navy #0D2A62, red #CB3438, gold; Poppins + Roboto; institute name/logo kept out of public pages |
| 1 | First prototype: six student screens with sample data | Single HTML file, no build tools needed |

## Roadmap

Five phases, each ending in a gate that must pass before the next starts. Phase 1 starts as soon as the Supabase project exists. Dates are not set yet; they depend on when the project is created.

| Phase | Focus | Gate to pass |
| --- | --- | --- |
| 1 | Connect: Supabase project, live keys in app, end-to-end test | Real-server checks all pass |
| 2 | Teacher tools: offline marks, timetable edit, release key, CSP | Teachers run a test cycle unaided |
| 3 | Admin + 2FA: account screens, staff two-factor, consent records | Office runs accounts; staff on 2FA |
| 4 | Pilot class: Pro plan backups, privacy notice, 2–4 week trial | Management signs off the pilot |
| 5 | Store release: Play Store, App Store, parent login | — |

### Phase 1: Connect and verify

1. Create the Supabase project (region South Asia, Mumbai) with an institute email. Turn on two-factor sign-in for that dashboard account.
2. Run `schema.sql`, then `seed.sql`. Turn off "Allow new users to sign up".
3. On the office PC, fill `backend/admin/.env`. Run `admin_tool.py check`, then create classes, one teacher and three test students.
4. Put the Project URL and anon key into `CONFIG`. Rebuild the APK and the iPhone web app.
5. Test end to end on the real server:
    1. A student signs in and is forced to change the password.
    2. A teacher creates a test, saves the key and uploads the sample sheet.
    3. Before publishing, the student sees nothing; after publishing, only their own result.
    4. A second student cannot see the first one's result.
    5. A teacher of another class cannot change the test.
6. Run the security assertions from `rls_test.sql` against the real project (test accounts only), then delete the test data.

**Gate:** every check in step 5 and 6 passes on the real project.

### Phase 2: Teacher tools and app hardening

1. Upload marks for written (offline) tests from Excel: one row per student, one column per subject.
2. Edit the timetable inside the app (teachers / admin).
3. Bundle the sign-in library inside the app with an integrity hash, and add a Content-Security-Policy.
4. Strip demo data, demo logins and the demo accounts panel from live builds.
5. Create a release signing key with a strong password, stored offline and in a password manager. Replace the demo key.

**Gate:** one class's teachers run a full test cycle (key, results, publish) without help.

### Phase 3: Admin tools and account security

1. Admin screens: import students and teachers from Excel, reset passwords, deactivate leavers. This runs through a server function, so the secret key never leaves the server. Built 14 Nov 2026 with per-student marks and attendance entry and the "only admin publishes" setting; still to verify on the real project.
2. Two-factor (TOTP) sign-in required for teachers and admins.
3. Revoke all sessions for a lost or shared device. Add an audit log viewer for admins.
4. Attendance upload.
5. Parental consent records (date, form version) linked to each student.

**Gate:** the office manages accounts without the command-line tool, and every staff account has two-factor on.

### Phase 4: Pilot with one class

1. Move Supabase to the Pro plan (about $25 / month) for daily backups and no pausing.
2. Publish the privacy notice and grievance contact in the app; collect parental consent.
3. Run one class for 2–4 weeks; collect feedback from students and teachers.
4. Rehearse incident response once (lost phone, suspected leak).
5. Set up the weekly export and the restore test.

**Gate:** management signs off on the pilot. Then roll out to all batches.

### Phase 5: Store release and extras

1. Google Play listing ($25 one-time) with the release key.
2. iPhone App Store build (Capacitor or Flutter) using a Mac or cloud Mac, plus the Apple Developer account ($99 / year).
3. "Result published" push notifications.
4. Parent login, linked to their child's account, read-only.
5. Gujarati and Hindi screens.

## Go-live security checklist

No real student data goes in until every box is ticked.

**Accounts and keys**

- [ ] Supabase account owned by an institute email, with two-factor on and at least two admins
- [ ] "Allow new users to sign up" turned off
- [ ] Secret / service_role key only in `backend/admin/.env` on the office PC; never sent by chat or email
- [ ] Database password stored in a password manager
- [ ] Demo teacher password (`teach@123`) and demo accounts absent from the live build
- [ ] Release signing key created with a strong password and backed up offline; demo key retired

**Database**

- [ ] `schema.sql` applied and Row Level Security on for every table (dashboard shows "RLS enabled")
- [ ] Security assertions re-run against the real project with test accounts, then test data deleted
- [ ] Daily backups on (Pro plan) and one restore tested
- [ ] Audit log checked after the first real upload

**App**

- [ ] `CONFIG` holds only the Project URL and anon key
- [ ] Sign-in library bundled with an integrity hash; Content-Security-Policy set
- [ ] HTTPS-only hosting for the iPhone web app
- [ ] Forced password change works for a new student
- [ ] Nothing visible to students before publishing (checked with a real student account)

**People and privacy**

- [ ] Parental consent clause on the admission form; consent collected for the pilot class
- [ ] Privacy notice and grievance contact shown in the app
- [ ] Retention period decided and written down
- [ ] Staff told never to share passwords or screenshots of other students' results

## Operations

Once live, a test cycle takes a teacher about five minutes in the app, and nothing reaches students until they press Publish.

### A test cycle (teacher)

1. Answer keys → **New test** (name, date, class).
2. Add the key question by question, or upload it from CSV / Excel using `answer_key_template.csv`.
3. After the test, Test results → upload the online test's result sheet → check the preview → **Save**.
4. Check the class rank list, then **Publish to students** for results, and for the key if solutions should be shown.
5. A mistake in the key? Fix the question; everyone is re-marked automatically.

### Office routines

| When | Task | How |
| --- | --- | --- |
| New admissions | Create student accounts | `admin_tool.py students students.csv` |
| Term start | Classes, teachers, timetable | `admin_tool.py classes / teachers / timetable` |
| Forgotten password | Reset and hand over in person | `admin_tool.py reset-password <ID>` |
| Weekly | Export key tables to CSV and store offline | Supabase dashboard → Table editor → Export (scripted in Phase 3) |
| Monthly | Review audit log and staff accounts; remove leavers | Admin view / dashboard |
| Each term | Test a backup restore | Supabase backups page |

### Incident response

| Situation | Do at once | Then |
| --- | --- | --- |
| Secret key exposed | Rotate the secret key in Supabase; update `.env` | Check `audit_log` and Auth logs for unknown activity |
| Staff account compromised | Reset its password; revoke its sessions | Review what it changed in `audit_log`; re-mark if needed |
| Wrong results published | **Hide from students** | Fix the key or sheet, re-check, publish again; tell the class |
| Phone lost | Reset that student's password | Revoke their sessions too (Phase 3 tool); marks are not stored on the phone, only the sign-in session |
| Personal data breach | Contain (rotate keys, hide data) | Inform management and affected parents; report to the Data Protection Board as the DPDP rules require |

## Project files, build and test

Everything lives in `D:\Live_Profile\Downloads\student`. The build tools sit outside it: `D:\AndroidTools` (JDK 17, Android SDK) and `D:\DevTools\pgsql` (PostgreSQL 16 for tests).

| Path | What it is |
| --- | --- |
| `student_portal.html` | The whole app (screens, demo data, live mode). The `CONFIG` block at the top switches to live |
| `backend/README.md` | Step-by-step server setup |
| `backend/supabase/schema.sql`, `seed.sql` | Database, security rules, server functions; starter data |
| `backend/test/run_tests.ps1`, `rls_test.sql`, `auth_stub.sql` | Local security test suite |
| `backend/admin/admin_tool.py`, `.env.example`, `*_example.csv` | Office account tool and its CSV layouts |
| `android/` | WebView app source, `build_apk.ps1`, `demo-release.jks` (demo signing key), the APK |
| `iphone/` | `make_web.py` (builds the home-screen web app), `web/`, the zip |
| `answer_key_template.csv`, `sample_online_test_export.csv` | Templates for teachers |
| `docs/` | This document |

**Commands** (from the project folder)

| Task | Command |
| --- | --- |
| Run the database security tests | `powershell -ExecutionPolicy Bypass -File backend\test\run_tests.ps1` |
| Build the Android APK | `powershell -ExecutionPolicy Bypass -File android\build_apk.ps1` |
| Build the iPhone web app | `python iphone\make_web.py` |
| Check the server connection | `python backend\admin\admin_tool.py check` |

Before each release, raise `$ver` in `build_apk.ps1` and `VERSION` in `make_web.py`. Installed phones only pick up a change when these numbers go up.

## Open decisions and risks

**Decisions needed**

| Decision | Options | Needed by |
| --- | --- | --- |
| Who owns the Supabase account | Institute IT email (recommended) or a named person | Phase 1 |
| Number of students, classes, branches | Sizes the plan; free tier covers a pilot | Phase 1 |
| Login email domain | A domain the institute owns, or the placeholder `students.example.com` | Phase 1 |
| Which online test platform | Name it; some can send results automatically, removing the upload step | Phase 2 |
| Marking scheme per test type | +4 / −1 / 0 default; numerical-answer questions may differ | Phase 2 |
| Parent login | Yes / no; read-only, linked to the child | Phase 5 |
| Data retention period | e.g. 1 year after the student leaves | Before go-live |
| Use of IIT Ashram name and logo | Only with the institute's written permission | Before any public release |

**Risks**

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Live mode not yet run against a real Supabase project | Hidden setup issues | Phase 1 end-to-end test before any real data |
| Free tier pauses after 7 idle days | App stops working during holidays | Pro plan before the pilot |
| Online test export layout changes | Import guesses columns wrong | Check screen + dropdowns; teacher confirms before saving |
| Single developer / office PC holds the keys | Lost access if the PC fails | Second admin, password manager, offline backup of the signing key |
| Students under 18 | Legal exposure under the DPDP Act without consent | Consent on the admission form before the pilot |
