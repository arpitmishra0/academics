-- Load test: database time of the biggest reads, as each role (LOCAL only). Run with psql; prints ms per query.
\timing on
\o NUL
begin; set local role authenticated; select set_config('request.jwt.claim.sub', (select id::text from public.app_users where login = 'ADM001'), true);
\echo Super Admin: marks
select count(*) from public.marks;
\echo Super Admin: attendance
select count(*) from public.attendance;
\echo Super Admin: students
select count(*) from public.students;
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub', (select id::text from public.app_users where login = 'LT-TEACHER'), true);
\echo Teacher: marks
select count(*) from public.marks;
\echo Teacher: students
select count(*) from public.students;
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub', (select id::text from public.app_users where login = 'LT-STUDENT'), true);
\echo Student: marks
select count(*) from public.marks;
\echo Student: my_attendance
select count(*) from public.my_attendance();
commit;
