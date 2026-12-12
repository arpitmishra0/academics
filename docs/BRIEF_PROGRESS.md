# IIT ASHRAM brief: build progress

How the app compares with the plan in [PLAN.md](PLAN.md) (*IIT ASHRAM – Institute Working Structure & Application Requirements, v1.0, 12 Dec 2026*).
This file is updated with every change made against the brief.

**Key:** ✅ done · 🟡 partly done · ⬜ not started · ❓ needs an institute decision (brief section 13) · 🔜 being built now

_Last updated: 12 Dec 2026_

---

## Build order agreed

| Step | Scope | Status |
|---|---|---|
| 1 | Board (CBSE/GSEB), level (Regular/Advance), academic year, MWF/TTS class days, class 6–10 subject set | ✅ |
| 2 | CPT templates, board-wise CPT schedule, key verified → marks complete → approved → released, "result by" date | ✅ |
| 3 | Doubt requests, student-risk list with follow-ups | ✅ |
| 4 | PTM slot booking with progress pack and notes, monthly study challenge | ✅ |

---

## 2. Institute operating model (source baseline)

| Item | Status | Where in the app / notes |
|---|---|---|
| Classes 6–10 as a batch attribute | ✅ | Batch → Class (6–12, Dropper) |
| Board: CBSE / GSEB | ✅ | Batch → Board; upload column "Board" |
| Level: Regular / Advance | ✅ | Batch → Level; upload column "Level" |
| Multiple centres (ALK, MKP, Vasna…) | ✅ | Settings → Centres; Centre Admin sees own centre only |
| Subjects: Maths, Physics, Chemistry, Biology, MAT, English, Social Science | ✅ | Subject colours and chapter lists added for MAT, English, Social Science |
| Class days MWF / TTS and time windows | ✅ | Batch → Class days (MWF / TTS / All buttons) + periods; the timetable maker respects them |
| Lecture plan (12 lectures 6–8, 15 lectures 9–10) | ✅ | Batch → weekly plan (subject, lectures a week, teacher) |
| Doubt sessions, weaker-student practice, school-exam extra classes, Olympiad, bridge courses | 🟡 | Doubts tab + "take in doubt class"; students needing support with follow-ups (extra class, remedial practice). Olympiad / bridge course planner later |
| Different chapters for different schools | ✅ | Syllabus tracker: each batch + subject has its own editable chapter list |
| Tests in the morning, objective + subjective | ✅ | Paper templates are Objective or Subjective; the 6–8 / 9–10 / Advance papers are separate templates |
| MCQ answer-key verification | ✅ | Result step 1 "Answer key verified" (who checked + when); required for objective, OMR and online papers |
| Results by Wednesday | ✅ | Each exam has a "Result by" date (default: the Wednesday after the test); overdue results show on Needs attention |
| CPT patterns 6–8 / 9–10 / Advance | ✅ | Tests & marks → CPT paper templates (8 defaults from the presentation, editable) |
| Olympiad mock tests (IMO / ISO) | ✅ | Practice / Question bank → Olympiad series (eligibility, enrolment, sessions, results) + "Olympiad mock" exams |
| School-pattern and board-pattern test series | ✅ | Tests & marks → + Test series (N tests at a fixed gap from a template) |
| Parent activities: orientation, PTM, career counselling | 🟡 | PTM ✅ (Parent meetings tab). Orientation / counselling as calendar events |
| Student activities: Teacher's Day, picnic, sports… | 🟡 | Calendar events + consents; registration later |
| Monthly study theme, tip and challenge | ✅ | Practice tab: this month's theme, tip, challenge, "I did it today", progress; defaults = the workbook's 12 themes; admin edits; batch participation table |

## 3. Core modules

| Module | Status | Notes |
|---|---|---|
| Institute setup & master data | ✅ | Centres, batches (board, level, year, class days), teachers, students, subjects, periods; academic-year roll-over |
| Admissions & student records | ✅ | Enquiries → follow-ups → visit/test → documents checklist → Admit (student + parent into a batch); Excel upload; Edit all users |
| Academic calendar | ✅ | Holidays, centre closed, tests, events, online, extra lectures |
| Timetable & lecture planner | ✅ | Generator with clash checks, upload, substitutions, versions |
| Attendance | ✅ | Present / absent / late, alerts, term summary |
| Syllabus & lesson progress | ✅ | Topics tab → Syllabus tracker (chapter status, finish-by date, behind plan) + topics covered per lecture |
| Tests & question papers | ✅ | Exams, paper templates, CPT schedule upload, answer keys, OMR. Paper upload/sharing not yet |
| Evaluation & results | ✅ | Marks entry, AB ≠ zero, 4-step result flow with approval, result-by date |
| Performance analytics | ✅ | Results & analysis, subject chart, comparison, weak spots |
| Doubt & academic support | ✅ | Doubts & support tab: ask with photo → subject teacher → answer or doubt class → student closes or reopens |
| Olympiad & enrichment | ✅ | Olympiad series + Practice tab (daily quiz, mocks, leagues) |
| PTM & counselling | ✅ | Plan PTM (time window, minutes per slot, desks, centre, batches) → parents book → appointment list with progress pack → notes + action items → actions tracked as follow-ups |
| Events & communication | ✅ | Notices, calendar events, consents; Messages to parents (templates, audience, WhatsApp chats / SMS CSV, send log). Automatic delivery receipts need a paid WhatsApp/SMS provider |
| Fees & accounts | ❓ | Brief says scope to confirm |
| Reports & audit | ✅ | Settings → Change history (Super Admin, live site); new tables audited too |

## 4. Student app

| Area | Status |
|---|---|
| Home dashboard | ✅ |
| My timetable (changes, cancelled, extra) | ✅ |
| Academic planner (chapter progress) | ✅ "Syllabus progress" in What was taught |
| Homework & practice | ✅ Homework tracker + Practice tab |
| Attendance | ✅ |
| Tests & exams (upcoming, syllabus) | ✅ |
| Results & analysis | ✅ |
| Doubt request (with photo) | ✅ "Ask a doubt" tab |
| Extra support sessions | 🟡 doubt class date shown on the doubt |
| Events & activities | 🟡 |
| Monthly study challenge | ✅ |
| Profile & requests | ✅ |

## 5. Teacher app

| Area | Status |
|---|---|
| My day | ✅ |
| Class attendance | ✅ |
| Lecture diary (topic taught) | ✅ |
| Syllabus tracker (planned / in progress / completed / revision) | ✅ |
| Homework & resources | 🟡 |
| Test operations (marks entry) | ✅ |
| Doubt management | ✅ waiting / doubt class / answered / closed, late after 48 h |
| Student mentoring (flags, notes, follow-ups) | ✅ Students needing support: flag, follow-up tasks with due date, done |
| PTM workspace | ✅ appointments of my batches' students, progress pack, notes, action items |
| Olympiad / support classes | ✅ Olympiad series: session attendance and results |
| Reports | 🟡 |

## 6. Admin app

| Area | Status |
|---|---|
| Academic year, boards, grades, subjects, batches, levels | ✅ step 1 |
| Import CPT schedule from Excel with validation | ✅ Tests & marks → CPT schedule from Excel (template download, preview, errors per row, re-upload updates) |
| Recurring timetable templates (MWF/TTS) | ✅ step 1 (class days per batch) |
| Clash detection before publishing | ✅ |
| Substitution / extra-class workflow | ✅ |
| Planned vs delivered lectures | ✅ lectures logged this week vs planned per subject; chapters behind plan |
| Assessment templates, paper sharing, negative marking | ✅ "Same paper as" another exam (answer key copied) |
| Test attendance separate from zero | ✅ (AB) |
| Approval before publishing results | ✅ |
| PTM scheduling and slot booking | ✅ no double booking (also enforced on the server); admin can book for a parent by phone |
| Student progress pack | ✅ attendance, recent tests, subject vs batch average, strengths, concerns, open follow-ups |
| Events with registration / consent | 🟡 |
| Message templates (WhatsApp/SMS/email) | ✅ templates + log (manual status); automatic delivery status needs a provider |
| Parent call and follow-up records | ✅ follow-ups |
| Dashboards (overview, delivery, assessment, risk…) | 🟡 Today + Needs attention (now with late doubts and at-risk students without follow-up) |

## 7. Workflows

| Workflow | Status |
|---|---|
| A. New admission | ✅ |
| B. Academic year setup | ✅ roll-over to the next year |
| C. Daily class (attendance + topic) | ✅ |
| D. Timetable change + notification | ✅ |
| E. CPT creation → publication | ✅ |
| F. Weak-student intervention | ✅ auto list (attendance < 75%, latest test < 40%, fall ≥ 10 points) + teacher flags + follow-ups |
| G. PTM | ✅ (notifications by WhatsApp/SMS in phase 5) |
| H. Olympiad | ✅ |
| I. Monthly study challenge | ✅ |
| J. School / board exam preparation | ✅ test series |

## 10. Roles and governance

| Item | Status |
|---|---|
| Super Admin, Centre Admin (own centre), Teacher, Student, Parent | ✅ enforced on the server (row-level security) |
| Academic Coordinator role | ✅ Settings → Academic Coordinators (a Centre Admin login with academic tabs only; same server rights as Centre Admin) |
| Accounts role | ❓ |
| Audit history for marks, attendance, timetable, results | ✅ Settings → Change history |
| Consent for minors' photos/events | 🟡 consents exist |

## What is still open

1. Fees & accounts: the brief marks it "scope to confirm" (decision needed)
2. Automatic WhatsApp / SMS sending with delivery receipts: needs a provider account (e.g. WhatsApp Business API or an SMS gateway) connected to the server
3. Event registration with capacity and attendance (consents exist); homework resources upload
4. A separate Academic Coordinator role on the server (today: a Centre Admin login shown as coordinator)
5. Before launch: set `DEV_EASY` to false in index.html (turns off stay-signed-in and "View as" on the live site)

## 13. Decisions needed from the institute (defaults used until then)

| Decision | Default in the app now |
|---|---|
| Academic year dates | 2026-27 on each batch |
| Regular / Advance placement rules | Set by admin per batch |
| Lecture count meaning | Per week |
| Absent vs zero | Absent (AB) is kept separate and not counted as zero |
| Rank / tie-breaker | Ranks hidden unless switched on (Visibility & privacy) |
| Result deadline | Wednesday after the test (changeable per exam) |
| Doubt reply time (SLA) | 48 hours |
| Fees in first release | Not included |

---

## Change log

| Date | Change |
|---|---|
| 12 Dec 2026 | Supabase address and key taken out of the code: placeholders in index.html, filled in at deploy by tools/inject-config.sh from the SUPABASE_URL and SUPABASE_KEY secrets (GitHub Actions secrets for Pages, Vercel environment variables via vercel.json); a deploy without them stops instead of going out |
| 12 Dec 2026 | Centres renamed to the branch names: Manjalpur (MAN) → Makarpura, Vasna (VAS) → Akshar Pavilion; the live database is updated the next time the Super Admin signs in. The clean-up tool no longer removes the four real centres |
| 12 Dec 2026 | Settings > Remove demo and test data (Super Admin): removes the built-in sample records (matched by id and name) and all test data with their marks, attendance, calendar days and notices; sample centres only when empty; real data stays. Shows the list first |
| 12 Dec 2026 | Data > Import a result workbook (Super Admin): reads the CPT result file (sheets 6, 7, 8-CBSE, 8-ADV, 9-GSEB …): branches → centres (pick or create), batches (level and board from the sheets), students by roll number, and every CPT with marks as a published test with its marks; marks above the maximum are listed and left out; no-mark students of a batch that took the test are absent. Preview first; loading the file again changes nothing |
| 12 Dec 2026 | Settings > Import the year calendar (Super Admin): reads the institute calendar workbook (Holidays & Key Dates, CPT sheets for CBSE/GSEB, Calendar month grids, Monthly Study Guide, Academic Activity) and adds holidays and no-class days, parent meetings, KHOJ/board exam days, dated events, CPT tests (per board, class group and level, from the paper templates; past tests optional) and the monthly study challenge. Preview first; re-loading skips what is already there. New paper template P9: CPT 6–8 objective (Maths + Science, 60 marks, 1 h) |
| 12 Dec 2026 | Test data: "Test enquiries & Olympiad" button in Batches & students (12 enquiries at every stage, IMO series running and NSO series with results, enrolments of the class 6–10 test students); same button removes them |
| 12 Dec 2026 | Remaining plan items: syllabus tracker (Topics tab), test series and shared papers (Tests & marks), Olympiad series (Practice / Question bank), admission enquiries and academic-year roll-over (Batches & students), messages to parents with templates and send log (Notices), Academic Coordinator logins and Change history (Settings). **Run `supabase/plan_tables.sql` once in Supabase** |
| 12 Dec 2026 | Step 4: Parent meetings tab (plan PTM with slots and desks, parent/student booking without double booking, admin phone booking, appointment list with progress pack, notes and action items that become follow-ups, PTM in the next 3 days with unbooked students on Needs attention); monthly study challenge in the Practice tab (12 workbook themes, admin edits, batch participation). **Run the updated `supabase/support_tables.sql` once more** (adds ptm_bookings and ptm_taken) |
| 12 Dec 2026 | Step 3: Doubts & support tab (students ask with photo, routed to the subject teacher of their batch, answer or doubt class, close / reopen, parents can view); Students needing support list with flags and follow-ups; Needs attention shows late doubts and at-risk students with no follow-up. **Run `supabase/support_tables.sql` once in Supabase** (tables doubts, risk_notes with row-level security) |
| 12 Dec 2026 | Step 2: CPT paper templates (8 defaults: 6–8 subjective, 6–7 and 8 school pattern, 8 advance objective, 9–10 objective regular/advance, 9–10 subjective Maths+Science and English+SS); template picker in Plan an exam fills subjects, marks, end time; CPT schedule upload from Excel; result steps key verified → marks complete → approved → released; result-by date with overdue alert. Note: key verification is recorded by the Centre Admin (teachers cannot change exam records on the server) |
| 12 Dec 2026 | Step 1: batch Board, Level, Academic year, Class days (MWF/TTS); timetable respects class days; subjects MAT, English, Social Science; Excel upload reads Board / Level / Class days / Academic year; class 6–10 test data follows the brief (CBSE, 6–8 MWF 12 lectures, 9–10 TTS 15 lectures, 8 test teachers) |
| 12 Dec 2026 | Before the brief: Practice tab (question bank, daily quiz, streaks, leagues, quest map, mock tests, pacing, weak spots), class-wise looks, Edit all users, simple student / teacher / question upload sheets |
