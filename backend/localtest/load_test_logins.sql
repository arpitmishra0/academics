-- Load test, step 3 (LOCAL only): one login per role to measure with. Password for all: LoadTest2026 (local test value).
delete from public.app_users where login like 'LT-%';
delete from auth.users where email like 'lt-%@students.example.com';
with pick as (
  select (select id from public.teachers order by id limit 1) as t,
         (select s.id from public.students s where s.batch = (select id from public.batches order by id limit 1) order by s.id limit 1) as s),
par as (select w.parent_id as p from public.parent_wards w, pick where w.student_id = pick.s limit 1),
u as (select * from (values ('00000000-0000-0000-0000-00000000aa01'::uuid, 'LT-TEACHER', 'teacher'),
                            ('00000000-0000-0000-0000-00000000aa02'::uuid, 'LT-STUDENT', 'student'),
                            ('00000000-0000-0000-0000-00000000aa03'::uuid, 'LT-PARENT', 'parent')) v(id, login, role)),
ins as (insert into auth.users (id, email, encrypted_password)
        select id, lower(login) || '@students.example.com', public.crypt('LoadTest2026', public.gen_salt('bf')) from u returning id)
insert into public.app_users (id, login, role, ref, centre, name, must_change_password, active)
select u.id, u.login, u.role, case u.role when 'teacher' then pick.t when 'student' then pick.s else (select p from par) end, null,
       'Load test ' || u.role, false, true
from u, pick;
select login, role, ref from public.app_users where login like 'LT-%' order by login;
