-- Load test, step 2 (LOCAL test database only): a term of attendance and test marks for every student.
-- 16 weeks of attendance for every lecture of the published week (about 5 % absent, 3 % late),
-- 12 published tests per course (JEE, NEET, Foundation) with marks for every student and subject.
-- Triggers (audit log) are switched off while loading so the log does not get 200,000 rows.
set session_replication_role = replica;
delete from public.attendance; delete from public.marks; delete from public.exams;

-- the weekly pattern from the published timetable: batch | Mon-P1 | subject
create temp table wk as
select split_part(l, '|', 1) as batch, split_part(split_part(l, '|', 2), '-', 1) as dow, split_part(split_part(l, '|', 2), '-', 2) as pn,
       split_part(split_part(l, '|', 3), '+', 1) as subject
from public.timetable t, jsonb_array_elements_text(t.data -> 'lessons') l where t.id = 'live';

create temp table days as
select d::date as day, to_char(d, 'Dy') as dow from generate_series(current_date - 112, current_date - 1, interval '1 day') d
where extract(isodow from d) < 7;

insert into public.attendance (id, day, batch, subject, absent, data)
select d.day || '|' || w.batch || '|' || w.pn, d.day, w.batch, w.subject,
       coalesce((select array_agg(s.id) from public.students s where s.batch = w.batch and random() < 0.05), '{}'),
       jsonb_build_object('by', 'Load test', 'at', d.day || 'T18:00:00', 'sub', w.subject,
         'late', coalesce((select jsonb_agg(s.id) from public.students s where s.batch = w.batch and random() < 0.03), '[]'::jsonb), 'na', '[]'::jsonb)
from days d join wk w on w.dow = d.dow;

-- tests: on Sundays (classes run Mon-Sat on alternate days), one per course, the last 12 Sundays
insert into public.exams (id, batches, published, data)
select 'LT' || c.course || n, (select array_agg(b.id) from public.batches b where b.data ->> 'course' = c.course), true,
       jsonb_build_object('name', c.course || ' test ' || n, 'mode', 'Written', 'date', (date_trunc('week', current_date)::date - 1 - (12 - n) * 7)::text, 'from', '10:00', 'to', '13:00',
                          'subjects', c.subjects, 'syl', 'Load test syllabus', 'published', true)
from (values ('JEE', '[["Physics",40],["Chemistry",40],["Maths",40]]'::jsonb), ('NEET', '[["Physics",60],["Chemistry",60],["Biology",60]]'::jsonb),
             ('Foundation', '[["Maths",50],["Science",50]]'::jsonb)) c(course, subjects), generate_series(1, 12) n;

insert into public.marks (exam_id, student_id, subject, value)
select e.id, s.id, sub ->> 0, case when random() < 0.03 then 'AB' else round(((sub ->> 1)::numeric * (0.35 + random() * 0.6)))::text end
from public.exams e join public.students s on s.batch = any(e.batches), jsonb_array_elements(e.data -> 'subjects') sub;

set session_replication_role = origin;
select 'attendance rows', count(*) from public.attendance union all select 'exams', count(*) from public.exams
union all select 'marks rows', count(*) from public.marks;
