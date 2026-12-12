# IIT ASHRAM: application plan

> This is the institute's brief (*IIT ASHRAM – Institute Working Structure & Application Requirements, v1.0, 12 Dec 2026*) converted to Markdown, kept word for word.
> Progress against this plan: [BRIEF_PROGRESS.md](BRIEF_PROGRESS.md).

---

**IIT ASHRAM**

Institute Working Structure  
& Application Requirements

A technical brief for the Student, Teacher and Admin applications

*Prepared from the supplied Planning presentation and Academic Calendar 2026–27 workbook*

Version 1.0 \| 12 December 2026

# 1. Purpose and how to use this document

This document converts the supplied IIT ASHRAM planning material into an institute-wide operating model and a functional specification for a digital platform. It is intended to be shared with the technical/product team as a discovery and build brief.

> **Important distinction**  
> Sections marked “Source baseline” describe information explicitly present in the supplied files. Sections marked “Recommended application design” translate those practices into software workflows and controls. They are proposed requirements, not claims that the institute already follows them.

## Source material reviewed

- **Planning.pptx (18 slides):** class scheduling, lecture counts, subject allocation, doubt/support classes, school-exam support, Olympiad scheduling, CPT patterns, result checking, parent/student activities, school-pattern tests and board-pattern tests.

- **IIT_Ashram_Calendar_2026-27_v2.xlsx:** CBSE and GSEB calendars and CPT schedules, holidays/key dates, PTM dates, tentative KHOJ dates, monthly academic activities and monthly study guide themes.

## Executive summary

IIT ASHRAM’s operating cycle is calendar-led and assessment-driven. The institute plans classes by grade, board, batch and level; runs recurring CPTs with different patterns for Classes 6–8 and 9–10; supports regular and advance cohorts; schedules Olympiad and bridge interventions; evaluates students; communicates results and conducts parent-facing and student-facing activities. The application should connect these activities through one shared student record and a single academic calendar.

- One institute master calendar should drive classes, tests, PTMs, holidays, activities, Olympiad sessions and notifications.

- The core data chain should be: student enrolment → batch/timetable → attendance and learning activity → assessment → result/analysis → intervention → parent communication.

- Student, teacher and admin interfaces should use the same underlying data but expose role-specific actions and permissions.

- Automation priority should focus first on timetable publishing, attendance, test setup, marks capture, result publication, PTM workflow and communication.

# 2. Institute operating model — source baseline

## 2.1 Academic segments and student grouping

The planning material explicitly covers Foundation Classes 6 to 10. The calendar workbook separates CBSE and GSEB planning. The presentation further distinguishes regular and advance batches, particularly for Classes 8, 9 and 10.

| **Dimension** | **Source-supported structure**                                                                                    | **Application implication**                                                   |
|---------------|-------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|
| Class         | Classes 6, 7, 8, 9 and 10                                                                                         | Grade is a mandatory student and batch attribute.                             |
| Board         | CBSE and GSEB calendars/schedules                                                                                 | Board-specific academic calendar, syllabus plan and CPT schedule.             |
| Level         | Regular and Advance batches (explicitly described for selected grades)                                            | Batch level and eligibility must be configurable; do not hard-code one model. |
| Centre        | Alkapuri is named in the presentation; workbook calendar references multiple centres including ALK, MKP and Vasna | Support multiple centres and centre-specific scheduling.                      |
| Subject group | Maths, Physics, Chemistry, Biology, MAT, English; Social Science for applicable grades                            | Subject enrolment and teacher allocation must be grade-aware.                 |

## 2.2 Class scheduling and lecture planning

The presentation defines a planning framework around number of lectures, days/timings, subjects and activities. It records the following Alkapuri timetable patterns:

| **Cohort**            | **Days** | **Time**          | **Lecture plan / subjects**                                                                                  |
|-----------------------|----------|-------------------|--------------------------------------------------------------------------------------------------------------|
| Classes 6, 7, 8       | MWF      | 4:15 PM – 7:00 PM | 12 lectures; Maths, Physics, Chemistry, Biology, MAT, English. Class 8 additionally includes Social Science. |
| Class 8 GSEB          | MWF      | 4:15 PM – 7:00 PM | Listed separately in the presentation; exact subject/lecture mapping should be configured.                   |
| Classes 9, 10 CBSE    | TTS      | 4:30 PM – 8:00 PM | 15 lectures; Maths, Physics, Chemistry, Biology, MAT, English, Social Science.                               |
| Classes 9, 10 GSEB    | TTS      | 3:45 PM – 7:20 PM | 15 lectures; same listed subject set.                                                                        |
| Advance Classes 9, 10 | TTS      | 4:30 PM – 8:00 PM | 15 lectures; Maths, Physics, Chemistry, Biology and MAT.                                                     |

The presentation also names doubt-session planning, scheduling for different types of students, practice sessions for weaker students, school-exam extra classes, different chapters for different schools, Olympiad class scheduling and bridge courses for regular-class students. It does not specify the exact operational rules, frequency or ownership for each intervention.

## 2.3 Test and assessment operations

The presentation describes tests as morning-session activities, with objective and subjective patterns, answer-key verification for MCQ tests, subjective checking and a target of publishing results by Wednesday. The calendar workbook provides dated CPT schedules separately for CBSE and GSEB.

| **Assessment stream** | **Source baseline**                                                                                                                                                                                                                                                     | **Operational note**                                                                                                                                                    |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| CPT Classes 6–8       | Recurring Sunday tests; most Maths/Science CPTs combine subjective and objective components. Separate English/MAT and, for Class 8, Social Science components appear in the schedule.                                                                                   | The exact test pattern varies by CPT number and grade.                                                                                                                  |
| CPT Classes 9–10      | Recurring Sunday tests; objective Maths/Science/MAT and subjective Maths/Science or Social Science/English papers.                                                                                                                                                      | CBSE and GSEB have separate schedules. Objective tests are listed as 100 marks for selected CPTs; subjective papers as 80 or 90 marks depending on subject combination. |
| Advance CPT           | Class 8 advance objective test is listed as 3 hours with Maths and MAT plus Science PCB MCQs; a 2-hour subjective test uses the regular batch paper. Classes 9–10 advance objective paper is separate from regular; subjective English/SS paper is the same as regular. | Configure paper variants and shared-paper rules explicitly.                                                                                                             |
| Olympiad mock tests   | Classes 6–10, regular and advance; Maths as per IMO pattern and Science as per ISO pattern (Physics, Chemistry, Biology and MAT).                                                                                                                                       | Calendar places IMO/NSO activities during working days in selected weeks.                                                                                               |
| School-pattern tests  | Classes 6–8: one before mid-term and two before final school exams. Class 9: same stated cadence.                                                                                                                                                                       | School/board and grade-specific test setup.                                                                                                                             |
| Board-pattern tests   | Class 10: one test in September before mid-term and five tests from December-end before board exams.                                                                                                                                                                    | Support a dedicated board-mock series.                                                                                                                                  |

### 2.4 CPT pattern details recorded in the planning presentation

| **Grade/cohort**          | **Paper pattern in presentation**                                                                                                                     |
|---------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| Classes 6–8 Maths         | 30 marks subjective: 5 questions × 2 marks, 4 × 3 marks and 2 × 4 marks.                                                                              |
| Classes 6–8 Science (PCB) | 10 marks subjective: 2 questions × 2 marks and 2 × 3 marks; the presentation also gives a 30-mark PCB subjective pattern for one school-pattern test. |
| Classes 6–7 English/MAT   | School-pattern test: English 40 marks subjective and MAT 20 marks.                                                                                    |
| Class 8 English/SS/MAT    | School-pattern test: English 35, Social Science 35 and MAT 10 marks.                                                                                  |
| Class 8 advance objective | 3 hours; Maths 45 MCQ + MAT 10 MCQ; Science 45 MCQ (15 each Physics, Chemistry, Biology).                                                             |
| Classes 9–10 objective    | Maths 45 MCQ/marks + MAT 10; Science 45 with 15 each Physics, Chemistry and Biology; 3 hours.                                                         |
| Classes 9–10 subjective   | Maths 45; Science 45 (15 each Physics, Chemistry, Biology); English 40; Social Science 40. Paper combinations are scheduled separately.               |

The Excel schedule contains its own marking-scheme summaries. The technical team should store marks, question counts and duration as configurable assessment-pattern records rather than treating every slide-level pattern as universal.

## 2.5 Results and evaluation

- MCQ answer keys are to be verified before final scoring.

- Subjective answers require checking/mark entry.

- The presentation states a result-publication target of Wednesday.

- The Excel CPT schedule has a “Result By” column, currently blank in the supplied workbook.

- The files do not define a complete rank, percentile, normalization, absent/zero, grace-mark or rechecking policy. These require institute decisions before implementation.

## 2.6 Parent-facing and student-facing activities

| **Activity group**  | **Items in source material**                                                                                               | **Application support**                                                                                |
|---------------------|----------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| Parent-centric      | Orientation; PTM scheduling; Class 10 career counselling.                                                                  | Invitations, appointment slots, student progress pack, attendance, minutes/action items and follow-up. |
| Student-centric     | Teacher’s Day; Children’s Day; picnic; sports day; Class 10 blessing ceremony.                                             | Event calendar, registration/consent, announcements, attendance and media/feedback records.            |
| Academic activities | Monthly seminars/study themes; Vedic Mathematics; neuroscience of learning; time management; Olympiad result distribution. | Event creation, target audience, centre, delivery mode, invitations and post-event follow-up.          |

## 2.7 Monthly academic and student development programme

The workbook includes a monthly study guide with a theme, tip and challenge. Themes run from goal setting/active recall/smart study through critical thinking, revision habits, exam preparation, focus and flow, time management, career clarity, board-exam mindset, final sprint and reflection. It also contains an Academic Activity plan with audience, seminar content and before/after marketing actions for selected months.

| **Month (2026–27)** | **Study theme**            | **Student-facing activity**                           |
|---------------------|----------------------------|-------------------------------------------------------|
| March/April 2026    | Orientation / Goal setting | Set academic goals; create annual CPT planner.        |
| May                 | Active recall              | Daily recall-based MCQ challenge.                     |
| June                | Smart study                | Ask and track at least one question per class.        |
| July                | Critical thinking          | Daily Sudoku/crossword challenge.                     |
| August              | Revision habits            | 15-minute daily revision.                             |
| September           | Exam preparation           | Timed numerical practice.                             |
| October             | Focus & flow               | Pomodoro homework tracking.                           |
| November            | Time management            | Track daily time use.                                 |
| December            | Career clarity             | Identify strengths and related professions.           |
| January 2027        | Board exam mindset         | Weekly full-length mock and error analysis.           |
| February            | Final sprint               | Target weakest chapters for revision.                 |
| March 2027          | Reflect & grow             | Rate subject progress and set next-year improvements. |

# 3. Recommended application architecture

> **Product principle**  
> Build one integrated institute platform with three role-based experiences — Student, Teacher and Admin — rather than three disconnected applications. Parent access can be added as a controlled fourth portal or as a linked guardian account.

## 3.1 Core modules

| **Module**                         | **Purpose**                                                                                               | **Primary users**                   |
|------------------------------------|-----------------------------------------------------------------------------------------------------------|-------------------------------------|
| Institute setup & master data      | Centres, academic years, boards, grades, subjects, batches, rooms, staff, roles and holidays.             | Admin                               |
| Admissions & student records       | Enquiry, admission, guardian details, documents, enrolment, batch assignment and status.                  | Admin; limited Student/Parent view  |
| Academic calendar                  | Central event and deadline calendar for classes, CPTs, holidays, PTMs, Olympiads and activities.          | All                                 |
| Timetable & lecture planner        | Create recurring schedules, subject/teacher/room allocation, lecture counts and substitutions.            | Admin, Teacher, Student             |
| Attendance                         | Class-wise attendance, late/leave/absent status and alerts.                                               | Teacher, Admin, Student/Parent view |
| Syllabus & lesson progress         | Chapter/topic plans, school-wise chapter differences, lesson completion and revision status.              | Teacher, Admin, Student             |
| Tests & question papers            | Assessment templates, paper versions, marks, duration, instructions, answer keys and assignment.          | Admin, Teacher                      |
| Evaluation & results               | OMR/MCQ scoring, subjective marking, moderation, result approval and publication.                         | Teacher, Admin, Student             |
| Performance analytics              | Subject/chapter trends, attendance-performance correlation, strengths, weaknesses and intervention flags. | Student, Teacher, Admin             |
| Doubt & academic support           | Doubt requests, doubt sessions, practice groups, extra classes and resolution tracking.                   | Student, Teacher, Admin             |
| Olympiad & enrichment              | Olympiad batches, mock tests, IMO/ISO pattern, participation and results.                                 | Teacher, Admin, Student             |
| PTM & counselling                  | Slot booking, progress reports, discussion notes, action items and follow-up.                             | Admin, Teacher, Parent/Student      |
| Events & communication             | Seminars, celebrations, picnics, sports, notices, consent and targeted messaging.                         | Admin, Student, Teacher             |
| Fees & accounts (scope to confirm) | Fee plans, instalments, receipts, dues and reconciliation.                                                | Admin; Parent/Student view          |
| Reports & audit                    | Operational dashboards, exports, change history and access logs.                                          | Admin                               |

## 3.2 Shared master data and relationships

| **Core record**      | **Important fields / relationships**                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------|
| Academic year        | Year name, start/end date, status, calendar version.                                                                |
| Centre               | Centre code/name, address, operating days, rooms, local timetable.                                                  |
| Student              | Unique ID, name, grade, board, centre, batch, level, admission status, guardian links.                              |
| Guardian             | Name, relationship, mobile/email, communication preference, linked students.                                        |
| Batch                | Grade, board, centre, level, academic year, capacity, assigned students.                                            |
| Subject & syllabus   | Subject, grade, board, chapter, topic, sequence, school-specific coverage.                                          |
| Staff & teacher      | Employee ID, subjects, grades, centre, availability, role and permissions.                                          |
| Timetable slot       | Date/day, start/end, batch, subject, teacher, room, lecture type, status.                                           |
| Assessment           | CPT/test identifier, grade, board, batch/level, pattern, date, duration, marks, paper version.                      |
| Assessment component | Subject, section, maximum marks, question type, count, marking rules.                                               |
| Student result       | Student, assessment, component marks, attendance status, score, percentage, rank (if approved), publication status. |
| Intervention         | Student, trigger/reason, assigned teacher, action, due date, outcome.                                               |
| Communication        | Audience, channel, template, scheduled/sent status, delivery status, linked event/result/PTM.                       |

# 4. Student application — proposed functionality

| **Student area**        | **What the student can do / see**                                                                                      | **Automation and value**                                                 |
|-------------------------|------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|
| Home dashboard          | Today’s timetable, next test, notices, pending homework, attendance summary and latest result.                         | Personalised daily landing page.                                         |
| My timetable            | Weekly timetable, subject, teacher, room/centre, changed/cancelled class and extra session.                            | Push notification on changes.                                            |
| Academic planner        | Subject → chapter → topic progress; class notes/materials; completed and upcoming topics.                              | Progress updates when teacher marks a topic complete.                    |
| Homework & practice     | Homework assigned, due date, attachment/link, submission and teacher feedback.                                         | Due reminders; overdue list.                                             |
| Attendance              | Class-wise present/absent/late history and attendance percentage.                                                      | Absence notification to guardian based on institute policy.              |
| Tests & exams           | Upcoming CPTs, pattern, subjects, marks, duration, instructions and syllabus coverage.                                 | Calendar reminders and preparation checklist.                            |
| Results & analysis      | Marks by subject/component, percentage, rank if published, comparison with own past performance and improvement areas. | Auto-generated report after result approval.                             |
| Doubt request           | Submit question/photo, select subject/chapter, urgency and preferred support slot; track status.                       | Route to relevant teacher; prevent unanswered requests from being lost.  |
| Extra support           | Assigned practice sessions, remedial groups, bridge classes, Olympiad sessions and school-exam classes.                | Student sees only assigned/eligible sessions.                            |
| Events & activities     | Seminars, competitions, picnics, sports, celebrations and registration/consent status.                                 | Targeted event notices.                                                  |
| Monthly study challenge | Theme, study tip, monthly challenge and self-tracking.                                                                 | Streak/progress features may be added after the core academic workflows. |
| Profile & requests      | Profile, guardian contacts, leave/request forms and support contact.                                                   | Structured request routing.                                              |

# 5. Teacher application — proposed functionality

| **Teacher area**         | **Actions and information**                                                                                                               |
|--------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| My day                   | Daily classes, batch lists, room, subject, substitutions and pending tasks.                                                               |
| Class attendance         | Take attendance in a few taps; edit within allowed window; record late/leave; submit final attendance.                                    |
| Lecture diary            | Record topic taught, subtopics, examples/questions covered, homework and next-class plan.                                                 |
| Syllabus tracker         | View prescribed chapter sequence and update topic status: planned, in progress, completed, revision.                                      |
| Homework & resources     | Create homework, attach notes/files, set due date and target batch; review submissions if enabled.                                        |
| Test operations          | View assigned invigilation/evaluation, download paper/answer key after authorised release, enter subjective marks.                        |
| Doubt management         | Receive and resolve student doubts; classify by subject/chapter; schedule doubt class.                                                    |
| Student mentoring        | View assigned students, performance/attendance flags, notes, parent communication history and follow-up actions, subject to access rules. |
| PTM workspace            | View assigned PTM slots, student progress sheet, discussion notes and agreed action items.                                                |
| Olympiad/support classes | Plan sessions, mark attendance, record practice and progress.                                                                             |
| Reports                  | Batch-wise attendance, syllabus completion, homework completion, assessment marks and pending work.                                       |

# 6. Admin application — proposed functionality

## 6.1 Academic operations control centre

- Create academic year, board-specific calendars, centres, grades, subjects, batches and batch levels.

- Import or enter annual CPT schedules from Excel; validate date, board, grade, test number, pattern and duplicate conflicts.

- Create recurring timetable templates (MWF/TTS or other patterns) and generate dated class instances.

- Allocate teachers, rooms and batches; detect teacher, room and batch clashes before publishing.

- Create substitution/extra-class workflows and notify affected students and teachers.

- Track planned versus delivered lectures and flag batches/subjects falling behind.

## 6.2 Assessment control centre

- Create reusable templates for objective, subjective and combined tests, with grade/board/level-specific variants.

- Define marks, duration, subject components, question counts, negative marking (if any), and paper-sharing rules.

- Assign question papers and answer keys with controlled access and version history.

- Record test attendance and absent status separately from a zero score.

- Support OMR/MCQ import or digital scoring, subjective mark entry, moderation and approval.

- Set a configurable result target date; the planning presentation identifies Wednesday as the target for result publication.

- Publish results only after authorised approval; notify students/guardians and generate downloadable reports.

## 6.3 Parent, event and communication operations

- Schedule orientation and PTM by centre, batch, grade, teacher or individual student.

- Offer PTM slot booking, avoid double-booking and generate teacher-wise appointment lists.

- Generate a student progress pack containing attendance, recent results, subject trends, syllabus coverage, strengths, concerns and action items.

- Create events with audience, date/time, venue, capacity, registration, consent and attendance.

- Use reusable templates for WhatsApp/SMS/email/push messages; maintain delivery and failure status.

- Record parent calls, PTM discussions and follow-up commitments against the student record.

## 6.4 Admin dashboards

| **Dashboard**      | **Suggested indicators**                                                                                                                        |
|--------------------|-------------------------------------------------------------------------------------------------------------------------------------------------|
| Institute overview | Active students by centre/grade/board/batch; admissions; attendance; upcoming events/tests; unresolved requests.                                |
| Academic delivery  | Planned vs delivered lectures; syllabus completion by batch/subject; cancelled and substituted classes.                                         |
| Assessment         | Tests scheduled/completed; papers pending; checking progress; marks entry completion; results awaiting approval; result publication timeliness. |
| Student risk       | Low attendance, falling marks, repeated absence, weak subject/chapter, missing homework and unresolved doubts.                                  |
| Teacher operations | Teaching load, attendance submission, syllabus updates, checking workload, PTM assignments and pending tasks.                                   |
| Parent engagement  | PTM attendance, calls/communications due, unresolved parent requests and follow-up completion.                                                  |
| Events & Olympiad  | Registrations, attendance, participation, results and event completion.                                                                         |

# 7. End-to-end workflows to automate

| **Workflow**                     | **Trigger → system steps → completion**                                                                                                                                                                                                                                         |
|----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| A. New admission                 | Admin creates enquiry/admission → captures student/guardian → selects academic year, board, grade, centre and batch → assigns student ID → sends login/onboarding message → student appears in timetable and class lists.                                                       |
| B. Academic year setup           | Admin selects year → imports calendar and holidays → configures board/grade CPT schedules → creates batches and recurring timetable → validates conflicts → publishes calendar.                                                                                                 |
| C. Daily class                   | System generates today’s class list → teacher views roster → marks attendance → records topic/lecture diary/homework → student timetable and academic progress update.                                                                                                          |
| D. Timetable change              | Admin/authorised user edits class or assigns substitute → system checks clashes → affected teacher/student notifications sent → change logged.                                                                                                                                  |
| E. CPT creation to publication   | Admin selects grade/board/level and template → creates paper and schedule → publishes test notice → attendance captured on test day → objective key verified and subjective marks entered → moderation/approval → result released → student analysis and guardian notification. |
| F. Weak-student intervention     | Rules identify risk from marks/attendance/homework/doubts → teacher reviews and confirms → assigns practice/remedial session → attendance and outcome recorded → risk status re-evaluated.                                                                                      |
| G. PTM                           | Admin creates PTM event and slots → teacher/student/guardian notified → slot booked → teacher receives progress pack → meeting notes/action items recorded → follow-up task assigned and tracked.                                                                               |
| H. Olympiad                      | Admin creates IMO/ISO series and grade eligibility → schedules mock/class → teacher records attendance and performance → results/participation shown on student profile.                                                                                                        |
| I. Monthly study challenge       | Admin publishes theme, tip and challenge → students track completion → teacher/admin sees participation → monthly completion summary generated.                                                                                                                                 |
| J. School/board exam preparation | Admin creates school-pattern or board-pattern series → links school-specific chapter coverage → schedules extra classes/mock tests → tracks attendance, marks and readiness.                                                                                                    |

# 8. Automation rules and notifications

| **Event / condition**                  | **Recommended automated action**                                                            | **Control**                                   |
|----------------------------------------|---------------------------------------------------------------------------------------------|-----------------------------------------------|
| Class timetable published/changed      | Notify affected students, teachers and guardians (configurable).                            | Only notify impacted users; log change.       |
| Attendance marked absent               | Notify guardian/student according to policy; add follow-up task after configured threshold. | Teacher correction window and admin override. |
| Test approaching                       | Reminders at configurable intervals; show subjects, pattern and duration.                   | Do not send duplicate reminders.              |
| Test completed                         | Create evaluation tasks for assigned teachers; track pending components.                    | Role-based access to papers/keys.             |
| MCQ key verified                       | Enable automated objective scoring.                                                         | Require verifier and version record.          |
| Subjective marks complete              | Move result to moderation/approval queue.                                                   | No direct publication by unauthorised users.  |
| Result approved                        | Publish student report and send notification.                                               | Results remain hidden until approved.         |
| Low attendance / declining performance | Create student risk flag and mentor follow-up task.                                         | Thresholds must be set by institute.          |
| Doubt submitted                        | Route to subject teacher; acknowledge request; escalate if unresolved past SLA.             | Define response SLA and escalation owner.     |
| PTM scheduled                          | Send invitation, slot confirmation and reminder; prepare progress pack.                     | Guardian communication preferences.           |
| Event created                          | Send targeted invitation; reminders; capture registration/consent.                          | Consent and privacy controls for minors.      |
| Homework due/overdue                   | Student reminder; teacher dashboard of pending submissions.                                 | Configurable reminder cadence.                |

# 9. Reports and analytics

- **Student report card:** test-wise and subject-wise marks, percentage, trend, attendance, syllabus coverage, homework and teacher observations.

- **Chapter mastery:** question/test performance mapped to chapter and topic; distinguish not tested from low performance.

- **Batch performance:** average, median, distribution, top/bottom improvement, subject-wise comparison and attendance.

- **Teacher/academic report:** planned vs delivered lectures, syllabus completion, assessment checking and student support actions.

- **Parent meeting report:** latest progress snapshot, discussion history, action owners and due dates.

- **Institute report:** centre/board/grade/batch roll-ups for leadership and operational planning.

# 10. Roles, permissions and governance

| **Role**                         | **Access principle**                                                                                                  |
|----------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Super Admin / Owner              | Institute-wide configuration, all centres, role management, approvals, audit and consolidated reports.                |
| Centre Admin                     | Assigned centre only: admissions, batches, timetables, attendance oversight, tests, PTMs and centre reports.          |
| Academic Coordinator             | Academic calendar, syllabus, timetable, test planning, result workflow and teacher task tracking within scope.        |
| Teacher                          | Assigned batches/students/subjects only; attendance, lecture diary, homework, marks, doubts, mentoring and PTM notes. |
| Student                          | Own timetable, attendance, academic resources, homework, tests, results, doubts and events.                           |
| Parent/Guardian (recommended)    | Only linked child/children; attendance, notices, results, PTM booking and requests.                                   |
| Accounts role (if fees included) | Fee records, receipts, dues and financial reports; no unnecessary access to academic notes.                           |

- Use least-privilege access and centre/batch scoping.

- Maintain audit history for marks edits, attendance edits, timetable changes, result approval and student-record changes.

- Protect student data; restrict sensitive notes and parent communications to authorised staff.

- Support consent and safe handling of photographs/videos from events involving minors.

- Define data retention, backup, export and account deactivation policies before launch.

# 11. Suggested phased implementation

| **Phase**                                  | **Build scope**                                                                                                                              | **Why this order**                                                               |
|--------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|
| Phase 1 — Core operations                  | Master data, admissions, student profiles, batch setup, academic calendar, timetable, teacher/student logins, attendance and notifications.  | Creates the trusted operating backbone and reduces daily manual coordination.    |
| Phase 2 — Assessment & results             | CPT templates, test calendar, paper/answer-key management, objective scoring, subjective marks, result approval, report cards and analytics. | Assessment is a recurring, high-volume process central to the supplied planning. |
| Phase 3 — Academic tracking & intervention | Syllabus/chapter tracker, lecture diary, homework, doubts, remedial sessions, mentoring and student-risk dashboard.                          | Connects results to day-to-day teaching and improvement actions.                 |
| Phase 4 — Parent & student engagement      | PTM booking, progress packs, communication history, events, monthly study challenges, Olympiad workflows and consent.                        | Automates parent-facing and enrichment activities.                               |
| Phase 5 — Advanced integrations            | OMR scanning, WhatsApp Business/SMS/email gateways, payment gateway/accounting, LMS/content integrations and advanced analytics.             | Add only after core data and workflows are stable.                               |

# 12. Technical and UX recommendations

- Mobile-first Student and Teacher experiences; responsive web Admin console for bulk operations and reporting.

- Use a single source of truth and a central event/calendar service; avoid separate calendars for each role.

- Support bulk Excel import/export for student lists, marks, schedules and reports, with validation preview and error logs.

- Provide configurable templates rather than hard-coded class, board, subject, marks or timing rules.

- Use workflow states such as Draft → Scheduled → Published → In Progress → Submitted → Reviewed → Approved → Released.

- Provide search by student ID/name, guardian contact, batch, centre, board and grade.

- Design for poor connectivity: save attendance/marks drafts locally where feasible and sync safely when online.

- Maintain notification preferences, delivery status, retry handling and message templates.

- Provide clear exception queues: timetable clash, missing attendance, pending marks, unverified answer key, overdue result, unresolved doubt and PTM follow-up.

# 13. Data and business rules that must be confirmed

The source files contain useful operating detail but do not define every rule needed for software implementation. The following decisions should be closed during technical discovery.

| **Decision area**                  | **Clarification required**                                                                                                                |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Academic year and centre structure | Confirm official start/end dates, active centres, centre codes and whether all centres follow the same timetable/calendar.                |
| Batch model                        | Confirm batch naming, capacity, regular/advance placement criteria, promotion rules and mid-year batch changes.                           |
| Timetable                          | Confirm exact lecture count meaning (per week/month/term), break times, room allocation, teacher availability and substitution authority. |
| Class 8 GSEB                       | Presentation shows a separate time slot; confirm all subjects, number of lectures and whether this applies across centres.                |
| Doubt/remedial/bridge classes      | Define eligibility, frequency, assignment owner, attendance and completion criteria.                                                      |
| Assessment policy                  | Confirm absent vs zero, negative marking, grace marks, rechecking, late marks, moderation, rank/tie-breaker and result visibility.        |
| Result SLA                         | Presentation says results by Wednesday; define the actual deadline by test type and whether holidays change it.                           |
| CPT calendar                       | Confirm final source of truth where calendar sheets and CPT schedule sheets differ or contain later revisions.                            |
| PTM                                | Confirm exact PTM dates, whether slots are centre/batch/teacher-specific, and how weekday PTMs are handled.                               |
| Communication                      | Confirm approved channels, sender identities, guardian consent, languages, quiet hours and escalation rules.                              |
| Fees                               | Confirm whether fees, receipts, dues, discounts and payment gateway are in the first release or excluded.                                 |
| Parent portal                      | Confirm whether guardians receive separate login accounts and what data each guardian can view.                                           |

# 14. Source-data quality checks before configuration

The supplied workbook should be treated as a planning input, not imported blindly. The technical team should build a validation screen and have the academic owner approve a clean, versioned master calendar.

- The CBSE and GSEB CPT schedules are separate and have different start dates and sequences. Preserve board-specific schedules; do not merge them into one universal CPT list.

- The presentation describes a result-by-Wednesday target, but the workbook’s “Result By” fields are blank. A deadline must be assigned to each scheduled assessment or generated by an approved rule.

- The workbook’s “Holidays & Key Dates” sheet includes PTM entries with repeated PTM labels and dates that should be reconciled against the calendar sheets before publishing.

- The Academic Activity sheet has some months with blank activity details. The app should allow a month to have no event rather than creating placeholder events.

- The presentation and workbook contain different levels of detail for assessment patterns. The approved marks pattern should be stored as a versioned assessment template and linked to each CPT.

- Some dates/descriptions in calendar cells may be merged or represented as free text. Import should parse into structured events and require human confirmation.

# 15. Recommended acceptance criteria

1.  An admin can create an academic year, centres, boards, grades, subjects, batches and users without developer intervention.

2.  An admin can import a board-specific calendar and CPT schedule, review validation errors and publish an approved version.

3.  Students and teachers see only their relevant timetable and receive notifications for material changes.

4.  Teachers can submit attendance and lecture progress from a mobile device; admin can identify missing submissions.

5.  An authorised user can create a CPT using a reusable template and assign the correct grade/board/level variant.

6.  Objective and subjective marks can be entered separately; absent is not silently converted to zero.

7.  Results cannot be published until required verification and approval steps are complete.

8.  A student can see their own result and meaningful subject-wise trend after publication.

9.  An admin can schedule PTMs, prevent slot clashes and record follow-up actions.

10. Every high-impact change has a timestamp, actor and before/after audit trail.

# 16. Suggested navigation map

| **Student app**     | **Teacher app**          | **Admin console**             |
|---------------------|--------------------------|-------------------------------|
| Home                | Today                    | Dashboard                     |
| Timetable           | My timetable             | Academic calendar             |
| Academic / Syllabus | My batches               | Centres & master data         |
| Homework / Practice | Attendance               | Students & admissions         |
| Tests & Results     | Lecture diary / syllabus | Batches & timetable           |
| Doubts / Support    | Homework & doubts        | Tests & evaluation            |
| Events / Notices    | Marks & evaluation       | Results & analytics           |
| Profile / Requests  | Mentoring / PTM          | PTM / events / communications |

# 17. Final recommendation to the technical team

Treat the platform as an Institute Operating System for IIT ASHRAM, not merely a student information app. The highest-value outcome is to connect academic planning, execution, assessment, intervention and parent communication in one traceable workflow. Begin with reliable master data, calendar, timetable, attendance and assessment operations. Then add student progress, mentoring, PTM and enrichment workflows on top of that foundation.

> **Proposed first workshop**  
> Use this document to run a 90–120 minute discovery session with the institute owner, academic coordinator, centre admin and representative teachers. Validate the open decisions in Section 13, approve the source calendar in Section 14, and convert the phased scope in Section 11 into a prioritised backlog.
