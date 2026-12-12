# IIT ASHRAM brief: build progress

How the app compares with the plan in *IIT ASHRAM – Institute Working Structure & Application Requirements, v1.0 (12 Dec 2026)*.
This file is updated with every change made against the brief.

**Key:** ✅ done · 🟡 partly done · ⬜ not started · ❓ needs an institute decision (brief section 13) · 🔜 being built now

_Last updated: 12 Dec 2026_

---

## Build order agreed

| Step | Scope | Status |
|---|---|---|
| 1 | Board (CBSE/GSEB), level (Regular/Advance), academic year, MWF/TTS class days, class 6–10 subject set | ✅ |
| 2 | CPT templates, board-wise CPT schedule, key verified → marks complete → approved → released, "result by" date | 🔜 |
| 3 | Doubt requests, student-risk list with follow-ups | ⬜ |
| 4 | PTM slot booking with progress pack and notes, monthly study challenge | ⬜ |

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
| Doubt sessions, weaker-student practice, school-exam extra classes, Olympiad, bridge courses | 🟡 | Extra lectures exist on the calendar; dedicated doubt/remedial workflow in step 3 |
| Different chapters for different schools | ⬜ | Later (syllabus tracker) |
| Tests in the morning, objective + subjective | 🟡 | Exams with subjects and max marks; objective/subjective parts in step 2 |
| MCQ answer-key verification | 🟡 | Answer keys + OMR exist; "verified by" step in step 2 |
| Results by Wednesday | ⬜ | "Result by" date in step 2 |
| CPT patterns 6–8 / 9–10 / Advance | ⬜ | CPT templates in step 2 |
| Olympiad mock tests (IMO / ISO) | 🟡 | Mock tests in Practice; Olympiad series in step 4 |
| School-pattern and board-pattern test series | ⬜ | Test series in step 2 |
| Parent activities: orientation, PTM, career counselling | 🟡 | Events on calendar; PTM booking in step 4 |
| Student activities: Teacher's Day, picnic, sports… | 🟡 | Calendar events + consents; registration later |
| Monthly study theme, tip and challenge | ⬜ | Step 4 |

## 3. Core modules

| Module | Status | Notes |
|---|---|---|
| Institute setup & master data | 🟡 | Centres, batches, teachers, students, subjects, periods. Academic year is per batch; no year roll-over yet |
| Admissions & student records | 🟡 | Add / edit / move / mark left, Excel upload, Edit all users. No enquiry stage or documents |
| Academic calendar | ✅ | Holidays, centre closed, tests, events, online, extra lectures |
| Timetable & lecture planner | ✅ | Generator with clash checks, upload, substitutions, versions |
| Attendance | ✅ | Present / absent / late, alerts, term summary |
| Syllabus & lesson progress | 🟡 | "Topics covered" after each lecture; chapter status tracker later |
| Tests & question papers | 🟡 | Exams, answer keys, OMR; templates in step 2 |
| Evaluation & results | 🟡 | Marks entry, absent ≠ zero, publish switch; approval flow in step 2 |
| Performance analytics | ✅ | Results & analysis, subject chart, comparison, weak spots |
| Doubt & academic support | ⬜ | Step 3 |
| Olympiad & enrichment | 🟡 | Practice tab (daily quiz, mocks, leagues); Olympiad series step 4 |
| PTM & counselling | ⬜ | Step 4 |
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
| Doubt request (with photo) | ⬜ step 3 |
| Extra support sessions | ⬜ step 3 |
| Events & activities | 🟡 |
| Monthly study challenge | ⬜ step 4 (streaks already exist in Practice) |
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
| Doubt management | ⬜ step 3 |
| Student mentoring (flags, notes, follow-ups) | ⬜ step 3 |
| PTM workspace | ⬜ step 4 |
| Olympiad / support classes | 🟡 mock tests in Practice |
| Reports | 🟡 |

## 6. Admin app

| Area | Status |
|---|---|
| Academic year, boards, grades, subjects, batches, levels | ✅ step 1 |
| Import CPT schedule from Excel with validation | ⬜ step 2 |
| Recurring timetable templates (MWF/TTS) | ✅ step 1 (class days per batch) |
| Clash detection before publishing | ✅ |
| Substitution / extra-class workflow | ✅ |
| Planned vs delivered lectures | 🟡 topics-due tracking |
| Assessment templates, paper sharing, negative marking | ⬜ step 2 |
| Test attendance separate from zero | ✅ (AB) |
| Approval before publishing results | 🟡 publish switch; formal approval in step 2 |
| PTM scheduling and slot booking | ⬜ step 4 |
| Student progress pack | ⬜ step 4 |
| Events with registration / consent | 🟡 |
| Message templates (WhatsApp/SMS/email) | ⬜ phase 5 |
| Parent call and follow-up records | ✅ follow-ups |
| Dashboards (overview, delivery, assessment, risk…) | 🟡 Today + Needs attention; risk in step 3 |

## 7. Workflows

| Workflow | Status |
|---|---|
| A. New admission | 🟡 |
| B. Academic year setup | 🟡 |
| C. Daily class (attendance + topic) | ✅ |
| D. Timetable change + notification | ✅ |
| E. CPT creation → publication | 🔜 step 2 |
| F. Weak-student intervention | ⬜ step 3 |
| G. PTM | ⬜ step 4 |
| H. Olympiad | ⬜ step 4 |
| I. Monthly study challenge | ⬜ step 4 |
| J. School / board exam preparation | ⬜ step 2 (test series) |

## 10. Roles and governance

| Item | Status |
|---|---|
| Super Admin, Centre Admin (own centre), Teacher, Student, Parent | ✅ enforced on the server (row-level security) |
| Academic Coordinator role | ⬜ |
| Accounts role | ❓ |
| Audit history for marks, attendance, timetable, results | 🟡 recorded on the server; screen later |
| Consent for minors' photos/events | 🟡 consents exist |

## 13. Decisions needed from the institute (defaults used until then)

| Decision | Default in the app now |
|---|---|
| Academic year dates | 2026-27 on each batch |
| Regular / Advance placement rules | Set by admin per batch |
| Lecture count meaning | Per week |
| Absent vs zero | Absent (AB) is kept separate and not counted as zero |
| Rank / tie-breaker | Ranks hidden unless switched on (Visibility & privacy) |
| Result deadline | Wednesday after the test (step 2) |
| Doubt reply time (SLA) | 48 hours (step 3) |
| Fees in first release | Not included |

---

## Change log

| Date | Change |
|---|---|
| 12 Dec 2026 | Step 1: batch Board, Level, Academic year, Class days (MWF/TTS); timetable respects class days; subjects MAT, English, Social Science; Excel upload reads Board / Level / Class days / Academic year; class 6–10 test data follows the brief (CBSE, 6–8 MWF 12 lectures, 9–10 TTS 15 lectures, 8 test teachers) |
| 12 Dec 2026 | Before the brief: Practice tab (question bank, daily quiz, streaks, leagues, quest map, mock tests, pacing, weak spots), class-wise looks, Edit all users, simple student / teacher / question upload sheets |
