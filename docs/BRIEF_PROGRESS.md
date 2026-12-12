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
| Different chapters for different schools | ⬜ | Later (syllabus tracker) |
| Tests in the morning, objective + subjective | ✅ | Paper templates are Objective or Subjective; the 6–8 / 9–10 / Advance papers are separate templates |
| MCQ answer-key verification | ✅ | Result step 1 "Answer key verified" (who checked + when); required for objective, OMR and online papers |
| Results by Wednesday | ✅ | Each exam has a "Result by" date (default: the Wednesday after the test); overdue results show on Needs attention |
| CPT patterns 6–8 / 9–10 / Advance | ✅ | Tests & marks → CPT paper templates (8 defaults from the presentation, editable) |
| Olympiad mock tests (IMO / ISO) | 🟡 | Mock tests in Practice + "Olympiad mock" exam type; series planner not yet |
| School-pattern and board-pattern test series | 🟡 | Exam types "School-pattern test", "Board-pattern test", "Olympiad mock" added; school-pattern templates for 6–7 and 8. No series planner yet |
| Parent activities: orientation, PTM, career counselling | 🟡 | PTM ✅ (Parent meetings tab). Orientation / counselling as calendar events |
| Student activities: Teacher's Day, picnic, sports… | 🟡 | Calendar events + consents; registration later |
| Monthly study theme, tip and challenge | ✅ | Practice tab: this month's theme, tip, challenge, "I did it today", progress; defaults = the workbook's 12 themes; admin edits; batch participation table |

## 3. Core modules

| Module | Status | Notes |
|---|---|---|
| Institute setup & master data | 🟡 | Centres, batches, teachers, students, subjects, periods. Academic year is per batch; no year roll-over yet |
| Admissions & student records | 🟡 | Add / edit / move / mark left, Excel upload, Edit all users. No enquiry stage or documents |
| Academic calendar | ✅ | Holidays, centre closed, tests, events, online, extra lectures |
| Timetable & lecture planner | ✅ | Generator with clash checks, upload, substitutions, versions |
| Attendance | ✅ | Present / absent / late, alerts, term summary |
| Syllabus & lesson progress | 🟡 | "Topics covered" after each lecture; chapter status tracker later |
| Tests & question papers | ✅ | Exams, paper templates, CPT schedule upload, answer keys, OMR. Paper upload/sharing not yet |
| Evaluation & results | ✅ | Marks entry, AB ≠ zero, 4-step result flow with approval, result-by date |
| Performance analytics | ✅ | Results & analysis, subject chart, comparison, weak spots |
| Doubt & academic support | ✅ | Doubts & support tab: ask with photo → subject teacher → answer or doubt class → student closes or reopens |
| Olympiad & enrichment | 🟡 | Practice tab (daily quiz, mocks, leagues), Olympiad mock exam type; IMO/ISO series planner not yet |
| PTM & counselling | ✅ | Plan PTM (time window, minutes per slot, desks, centre, batches) → parents book → appointment list with progress pack → notes + action items → actions tracked as follow-ups |
| Events & communication | 🟡 | Notices with audience, calendar events, consents; WhatsApp/SMS later (phase 5) |
| Fees & accounts | ❓ | Brief says scope to confirm |
| Reports & audit | 🟡 | Audit log on the server; no audit screen yet |

## 4. Student app

| Area | Status |
|---|---|
| Home dashboard | ✅ |
| My timetable (changes, cancelled, extra) | ✅ |
| Academic planner (chapter progress) | 🟡 "What was taught" list |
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
| Syllabus tracker (planned / in progress / completed / revision) | ⬜ |
| Homework & resources | 🟡 |
| Test operations (marks entry) | ✅ |
| Doubt management | ✅ waiting / doubt class / answered / closed, late after 48 h |
| Student mentoring (flags, notes, follow-ups) | ✅ Students needing support: flag, follow-up tasks with due date, done |
| PTM workspace | ✅ appointments of my batches' students, progress pack, notes, action items |
| Olympiad / support classes | 🟡 mock tests in Practice |
| Reports | 🟡 |

## 6. Admin app

| Area | Status |
|---|---|
| Academic year, boards, grades, subjects, batches, levels | ✅ step 1 |
| Import CPT schedule from Excel with validation | ✅ Tests & marks → CPT schedule from Excel (template download, preview, errors per row, re-upload updates) |
| Recurring timetable templates (MWF/TTS) | ✅ step 1 (class days per batch) |
| Clash detection before publishing | ✅ |
| Substitution / extra-class workflow | ✅ |
| Planned vs delivered lectures | 🟡 topics-due tracking |
| Assessment templates, paper sharing, negative marking | 🟡 templates ✅, negative marks ✅, paper sharing between batches ⬜ |
| Test attendance separate from zero | ✅ (AB) |
| Approval before publishing results | ✅ |
| PTM scheduling and slot booking | ✅ no double booking (also enforced on the server); admin can book for a parent by phone |
| Student progress pack | ✅ attendance, recent tests, subject vs batch average, strengths, concerns, open follow-ups |
| Events with registration / consent | 🟡 |
| Message templates (WhatsApp/SMS/email) | ⬜ phase 5 |
| Parent call and follow-up records | ✅ follow-ups |
| Dashboards (overview, delivery, assessment, risk…) | 🟡 Today + Needs attention (now with late doubts and at-risk students without follow-up) |

## 7. Workflows

| Workflow | Status |
|---|---|
| A. New admission | 🟡 |
| B. Academic year setup | 🟡 |
| C. Daily class (attendance + topic) | ✅ |
| D. Timetable change + notification | ✅ |
| E. CPT creation → publication | ✅ |
| F. Weak-student intervention | ✅ auto list (attendance < 75%, latest test < 40%, fall ≥ 10 points) + teacher flags + follow-ups |
| G. PTM | ✅ (notifications by WhatsApp/SMS in phase 5) |
| H. Olympiad | ⬜ next (IMO/ISO series, eligibility) |
| I. Monthly study challenge | ✅ |
| J. School / board exam preparation | 🟡 exam types + templates; series planner later |

## 10. Roles and governance

| Item | Status |
|---|---|
| Super Admin, Centre Admin (own centre), Teacher, Student, Parent | ✅ enforced on the server (row-level security) |
| Academic Coordinator role | ⬜ |
| Accounts role | ❓ |
| Audit history for marks, attendance, timetable, results | 🟡 recorded on the server; screen later |
| Consent for minors' photos/events | 🟡 consents exist |

## What is still open (suggested next)

1. Olympiad series (IMO/ISO) with grade eligibility and mock schedule (workflow H)
2. Syllabus tracker per chapter (planned / in progress / completed / revision) and planned-vs-delivered report
3. Paper sharing between Regular and Advance batches; school-pattern / board-pattern series planner
4. Academic Coordinator role; audit history screen
5. Admission enquiry stage and documents; academic-year roll-over
6. WhatsApp / SMS / email templates and delivery status (phase 5)
7. Before launch: set `DEV_EASY` to false in index.html (turns off stay-signed-in and "View as" on the live site)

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
| 12 Dec 2026 | Step 4: Parent meetings tab (plan PTM with slots and desks, parent/student booking without double booking, admin phone booking, appointment list with progress pack, notes and action items that become follow-ups, PTM in the next 3 days with unbooked students on Needs attention); monthly study challenge in the Practice tab (12 workbook themes, admin edits, batch participation). **Run the updated `supabase/support_tables.sql` once more** (adds ptm_bookings and ptm_taken) |
| 12 Dec 2026 | Step 3: Doubts & support tab (students ask with photo, routed to the subject teacher of their batch, answer or doubt class, close / reopen, parents can view); Students needing support list with flags and follow-ups; Needs attention shows late doubts and at-risk students with no follow-up. **Run `supabase/support_tables.sql` once in Supabase** (tables doubts, risk_notes with row-level security) |
| 12 Dec 2026 | Step 2: CPT paper templates (8 defaults: 6–8 subjective, 6–7 and 8 school pattern, 8 advance objective, 9–10 objective regular/advance, 9–10 subjective Maths+Science and English+SS); template picker in Plan an exam fills subjects, marks, end time; CPT schedule upload from Excel; result steps key verified → marks complete → approved → released; result-by date with overdue alert. Note: key verification is recorded by the Centre Admin (teachers cannot change exam records on the server) |
| 12 Dec 2026 | Step 1: batch Board, Level, Academic year, Class days (MWF/TTS); timetable respects class days; subjects MAT, English, Social Science; Excel upload reads Board / Level / Class days / Academic year; class 6–10 test data follows the brief (CBSE, 6–8 MWF 12 lectures, 9–10 TTS 15 lectures, 8 test teachers) |
| 12 Dec 2026 | Before the brief: Practice tab (question bank, daily quiz, streaks, leagues, quest map, mock tests, pacing, weak spots), class-wise looks, Edit all users, simple student / teacher / question upload sheets |
