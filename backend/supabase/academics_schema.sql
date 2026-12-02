-- =====================================================================
-- Academics app database (Supabase / PostgreSQL 15+) — for app/academics_app.html
-- Run once in a NEW Supabase project: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run. Do not run the old schema.sql (student portal) in the same project.
--
-- Each app record is one row: an id, the columns the security rules need, and the
-- rest of the record in `data` (jsonb), so the app's own record shape is kept.
--
-- Who sees what (Row Level Security, checked by the server on every request):
--   sa (Super Admin)   everything
--   ca (Centre Admin)  everything of their centre (all centres while app_users.centre is empty)
--   teacher            master data, the timetable, students and exams of the batches they teach,
--                      their own leave and unavailable times; writes topics and marks only for
--                      the batch + subject they are assigned to, and only before results are published
--   student            own record, own batch, own homework tracker; marks/answers/keys only after publish
--   parent             the same for each linked ward; the ward's homework tracker only if the
--                      institute's choice allows it (settings 'rules' -> parentHw)
--   not signed in      nothing
-- The timetable row 'live' is the published week (everyone); 'draft' and 'versions' are admins only.
-- Attendance: the teacher of the lecture (or its substitute) writes it today/yesterday; students and parents read
-- only their own through my_attendance(), never classmates'. One-day changes (substitute, cancel, online) and the
-- term calendar are written by admins; a substitute may only answer their own request.
-- Accounts are created on the office PC with backend/admin/academics_admin.py (secret key),
-- never from the app. Every change is written to audit_log.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- who is signed in ----------
create table if not exists public.app_users (
  id                   uuid primary key references auth.users(id) on delete cascade,
  login                text not null unique,          -- ADM001 / TCH001 / ALK26-0001 / 9824000101
  role                 text not null check (role in ('sa','ca','teacher','student','parent')),
  ref                  text,                          -- teacher / student / parent id in the tables below
  centre               text,                          -- Centre Admin's centre (null = all)
  name                 text not null,
  must_change_password boolean not null default true,
  active               boolean not null default true,
  created_at           timestamptz not null default now()
);

-- ---------- records ----------
create table if not exists public.settings     (key text primary key, value jsonb not null);
create table if not exists public.centres      (id text primary key, data jsonb not null);
create table if not exists public.teachers     (id text primary key, data jsonb not null);
create table if not exists public.teacher_off  (teacher_id text primary key references public.teachers(id) on delete cascade,
                                                off jsonb not null default '[]', off_why jsonb not null default '{}');
create table if not exists public.batches      (id text primary key, centre text not null, data jsonb not null);
create table if not exists public.combos       (id text primary key, centre text, data jsonb not null);
create table if not exists public.students     (id text primary key, batch text not null, data jsonb not null);
create table if not exists public.parents      (id text primary key, data jsonb not null);
create table if not exists public.parent_wards (parent_id text not null references public.parents(id) on delete cascade,
                                                student_id text not null references public.students(id) on delete cascade,
                                                primary key (parent_id, student_id));
create table if not exists public.timetable    (id text primary key default 'live', data jsonb not null,
                                                updated_at timestamptz not null default now());
create table if not exists public.leaves       (id text primary key, teacher_id text not null, status text not null default 'pending', data jsonb not null);
create table if not exists public.topics       (key text primary key, batch text not null, subject text not null, data jsonb not null);
create table if not exists public.exams        (id text primary key, batches text[] not null, published boolean not null default false, data jsonb not null);
create table if not exists public.marks        (exam_id text not null references public.exams(id) on delete cascade,
                                                student_id text not null references public.students(id) on delete cascade,
                                                subject text not null,
                                                value text not null check (value = 'AB' or value ~ '^-?[0-9]+(\.[0-9]+)?$'),
                                                primary key (exam_id, student_id, subject));
create table if not exists public.answer_keys  (exam_id text primary key references public.exams(id) on delete cascade, data jsonb not null);
create table if not exists public.responses    (exam_id text not null references public.exams(id) on delete cascade,
                                                student_id text not null references public.students(id) on delete cascade,
                                                data jsonb not null, primary key (exam_id, student_id));
create table if not exists public.hw_plans     (student_id text primary key references public.students(id) on delete cascade, data jsonb not null);
create table if not exists public.calendar     (id text primary key, centre text, data jsonb not null);
create table if not exists public.daily        (id text primary key, day date not null, batch text not null, sub_teacher text, data jsonb not null);
create table if not exists public.attendance   (id text primary key, day date not null, batch text not null, subject text not null,
                                                absent text[] not null default '{}', data jsonb not null default '{}');
create table if not exists public.notes        (id text primary key, who text not null default 'all' check (who in ('all','staff','learners')),
                                                centre text, batches text[] not null default '{}', data jsonb not null);
-- added 2026-12-01 (rules from the IIT Ashram demo): requests from students/parents (backup class, leave early),
-- follow-ups on the admins' Needs-attention list, and parents' consent
create table if not exists public.requests     (id text primary key, student_id text not null references public.students(id) on delete cascade, centre text,
                                                status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
                                                data jsonb not null);
create table if not exists public.followups    (id text primary key, centre text, data jsonb not null);
create table if not exists public.consents     (parent_id text primary key references public.parents(id) on delete cascade, data jsonb not null);
create table if not exists public.audit_log    (id bigserial primary key, at timestamptz not null default now(), user_id uuid,
                                                login text, tbl text not null, row_key text, action text not null, before jsonb, after jsonb);

create index if not exists students_batch_idx on public.students(batch);
create index if not exists marks_student_idx  on public.marks(student_id);
create index if not exists topics_batch_idx   on public.topics(batch);
create index if not exists leaves_teacher_idx on public.leaves(teacher_id);
create index if not exists attendance_batch_day_idx on public.attendance(batch, day);
create index if not exists daily_day_idx on public.daily(day);
create index if not exists requests_student_idx on public.requests(student_id);

-- ---------- helpers (security definer: they read app_users without being blocked by its own rules) ----------
create or replace function public.me() returns public.app_users language sql stable security definer set search_path = public as
$$ select * from public.app_users where id = auth.uid() and active $$;

create or replace function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from public.app_users where id = auth.uid() and active $$;

create or replace function public.my_ref() returns text language sql stable security definer set search_path = public as
$$ select ref from public.app_users where id = auth.uid() and active $$;

create or replace function public.is_sa() returns boolean language sql stable as $$ select coalesce(public.my_role() = 'sa', false) $$;

-- admin for a centre: Super Admin, or a Centre Admin of that centre (or of all centres)
create or replace function public.is_admin_for(c text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.app_users u where u.id = auth.uid() and u.active
                  and (u.role = 'sa' or (u.role = 'ca' and (u.centre is null or u.centre = c)))) $$;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.app_users u where u.id = auth.uid() and u.active and u.role in ('sa','ca')) $$;

create or replace function public.batch_centre(b text) returns text language sql stable security definer set search_path = public as
$$ select centre from public.batches where id = b $$;

-- batch + subject pairs a teacher is assigned to: the batches' weekly plans [subject, n, teacher] and combined classes
create or replace function public.teacher_pairs(t text) returns table(batch text, subject text)
language sql stable security definer set search_path = public as $$
  select b.id, n->>0 from public.batches b, jsonb_array_elements(b.data->'needs') n where n->>2 = t
  union
  select x.b, c.data->>'sub' from public.combos c, jsonb_array_elements_text(c.data->'batches') x(b) where c.data->>'t' = t $$;

create or replace function public.my_teacher_batches() returns setof text language sql stable security definer set search_path = public as
$$ select distinct batch from public.teacher_pairs(public.my_ref()) where public.my_role() = 'teacher' $$;

create or replace function public.teaches(b text, s text) returns boolean language sql stable security definer set search_path = public as
$$ select public.my_role() = 'teacher' and exists (select 1 from public.teacher_pairs(public.my_ref()) p where p.batch = b and p.subject = s) $$;

-- the students a learner may see: themself, or a parent's wards
create or replace function public.my_students() returns setof text language sql stable security definer set search_path = public as $$
  select public.my_ref() where public.my_role() = 'student'
  union
  select w.student_id from public.parent_wards w where public.my_role() = 'parent' and w.parent_id = public.my_ref() $$;

create or replace function public.my_batches() returns setof text language sql stable security definer set search_path = public as
$$ select distinct s.batch from public.students s where s.id in (select public.my_students()) $$;

create or replace function public.student_batch(sid text) returns text language sql stable security definer set search_path = public as
$$ select batch from public.students where id = sid $$;

create or replace function public.exam_batches(e text) returns text[] language sql stable security definer set search_path = public as
$$ select batches from public.exams where id = e $$;

create or replace function public.travel_edit_ok() returns boolean language sql stable security definer set search_path = public as
$$ select public.is_sa() or (public.my_role() = 'ca' and coalesce((select value->>'travelEdit' from public.settings where key = 'rules'), 'sa') = 'both') $$;

-- a substitute sees the students of the batch they cover (from yesterday on, while the request is not declined),
-- so they can take attendance. (daily is created further down; plpgsql checks it only when called)
create or replace function public.subs_batch(b text) returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  return public.my_role() = 'teacher' and exists (select 1 from public.daily d where d.batch = b and d.sub_teacher = public.my_ref()
           and d.day >= current_date - 1 and coalesce(d.data->>'ok','pending') <> 'declined');
end $$;

-- may the signed-in person see this student at all?
create or replace function public.can_see_student(sid text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s where s.id = sid and (
           s.id in (select public.my_students())
        or public.is_admin_for(public.batch_centre(s.batch))
        or s.batch in (select public.my_teacher_batches())
        or public.subs_batch(s.batch))) $$;

create or replace function public.exam_visible(bs text[]) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_sa()
      or exists (select 1 from unnest(bs) b where public.is_admin_for(public.batch_centre(b))
                                             or b in (select public.my_teacher_batches())
                                             or b in (select public.my_batches())) $$;

create or replace function public.exam_published(e text) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select published from public.exams where id = e), false) $$;

create or replace function public.parent_hw_allowed() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select (value->>'parentHw')::boolean from public.settings where key = 'rules'), true) $$;

-- the institute's visibility switches ('rules' -> vis), e.g. vis_on('parentMarks', true). Ranks are off unless switched on.
create or replace function public.vis_on(k text, def boolean) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select (value->'vis'->>k)::boolean from public.settings where key = 'rules'), def) $$;

-- ---------- fast forms for the security rules (2026-12-02 load test with 5,000 students: rules that called a
-- function for every row took 2-3 minutes to read the marks). Each of these returns a list the database works out ONCE
-- per request; the rules only look rows up in it. Same answers as is_admin_for(), can_see_student(), exam_published().
create or replace function public.is_admin_all() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.app_users u where u.id = auth.uid() and u.active and (u.role = 'sa' or (u.role = 'ca' and u.centre is null))) $$;
create or replace function public.my_admin_centres() returns setof text language sql stable security definer set search_path = public as
$$ select u.centre from public.app_users u where u.id = auth.uid() and u.active and u.role = 'ca' and u.centre is not null $$;
create or replace function public.my_admin_batches() returns setof text language sql stable security definer set search_path = public as
$$ select b.id from public.batches b where public.is_admin_all() or b.centre in (select public.my_admin_centres()) $$;
create or replace function public.my_sub_lessons() returns setof text language sql stable security definer set search_path = public as
$$ select d.id from public.daily d where public.my_role() = 'teacher' and d.sub_teacher = public.my_ref() and coalesce(d.data->>'ok','pending') <> 'declined' $$;
create or replace function public.my_sub_batches() returns setof text language sql stable security definer set search_path = public as
$$ select distinct d.batch from public.daily d where public.my_role() = 'teacher' and d.sub_teacher = public.my_ref()
     and d.day >= current_date - 1 and coalesce(d.data->>'ok','pending') <> 'declined' $$;
create or replace function public.my_teacher_students() returns setof text language sql stable security definer set search_path = public as
$$ select s.id from public.students s where s.batch in (select public.my_teacher_batches()) or s.batch in (select public.my_sub_batches()) $$;
-- the students of the batches an admin runs (Super Admin: everyone; Centre Admin: their centre's students only)
create or replace function public.my_admin_students() returns setof text language sql stable security definer set search_path = public as
$$ select s.id from public.students s where s.batch in (select public.my_admin_batches()) $$;
create or replace function public.published_exam_ids() returns setof text language sql stable security definer set search_path = public as
$$ select id from public.exams where published $$;
create or replace function public.my_pairs() returns table(batch text, subject text) language sql stable security definer set search_path = public as
$$ select p.batch, p.subject from public.teacher_pairs(public.my_ref()) p where public.my_role() = 'teacher' $$;

-- the centres a teacher works at, or a learner's batches' centres
create or replace function public.my_centres() returns setof text language sql stable security definer set search_path = public as $$
  select jsonb_array_elements_text(t.data->'centres') from public.teachers t where public.my_role() = 'teacher' and t.id = public.my_ref()
  union
  select public.batch_centre(b) from public.my_batches() b $$;

-- is the signed-in teacher the substitute for this lecture? (lesson id 'YYYY-MM-DD|batch|P4')
create or replace function public.subs_for(lesson text) returns boolean language sql stable security definer set search_path = public as
$$ select public.my_role() = 'teacher' and exists (select 1 from public.daily d where d.id = lesson and d.sub_teacher = public.my_ref()
                                                   and coalesce(d.data->>'ok','pending') <> 'declined') $$;

-- may this teacher take attendance for this lecture? their batch + subject, or they cover it; only today and yesterday
create or replace function public.att_ok(lesson text, b text, s text, d date) returns boolean language sql stable security definer set search_path = public as
$$ select d between current_date - 1 and current_date and (public.teaches(b, s) or public.subs_for(lesson)) $$;

-- does this reason apply at once (no approval)? sick and emergency by default; the institute's choice ('rules' -> appr)
create or replace function public.leave_auto(r text) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select value->'appr'->>r from public.settings where key = 'rules'),
                   case when r in ('sick','emergency') then 'auto' end) = 'auto' $$;

-- a substitute may only answer (accept / decline) their own request, nothing else in it
create or replace function public.daily_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if new.id <> old.id or new.day <> old.day or new.batch <> old.batch or new.sub_teacher is distinct from old.sub_teacher
     or (new.data - 'ok' - 'ans') <> (old.data - 'ok' - 'ans') or coalesce(new.data->>'ok','') not in ('accepted','declined') then
    raise exception 'A substitute can only accept or decline the request';
  end if;
  return new;
end $$;
drop trigger if exists daily_guard on public.daily;
create trigger daily_guard before update on public.daily for each row execute function public.daily_guard();

-- a student or parent may only cancel their own waiting request, nothing else in it
create or replace function public.requests_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;   -- the office tool (secret key) or an admin
  if new.id <> old.id or new.student_id <> old.student_id or new.centre is distinct from old.centre or new.data <> old.data
     or old.status <> 'pending' or new.status <> 'cancelled' then
    raise exception 'A request can only be cancelled while it is waiting';
  end if;
  return new;
end $$;
drop trigger if exists requests_guard on public.requests;
create trigger requests_guard before update on public.requests for each row execute function public.requests_guard();

-- ---------- audit log on every table ----------
create or replace function public.audit() returns trigger language plpgsql security definer set search_path = public as $$
declare k text; u public.app_users;
begin
  select * into u from public.app_users where id = auth.uid();
  k := coalesce(to_jsonb(coalesce(new, old))->>'id', to_jsonb(coalesce(new, old))->>'key',
                concat_ws('|', to_jsonb(coalesce(new, old))->>'exam_id', to_jsonb(coalesce(new, old))->>'student_id',
                               to_jsonb(coalesce(new, old))->>'subject', to_jsonb(coalesce(new, old))->>'teacher_id',
                               to_jsonb(coalesce(new, old))->>'parent_id'));
  insert into public.audit_log(user_id, login, tbl, row_key, action, before, after)
  values (auth.uid(), u.login, tg_table_name, k, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['settings','centres','teachers','teacher_off','batches','combos','students','parents','parent_wards',
                           'timetable','leaves','topics','exams','marks','answer_keys','responses','app_users',
                           'calendar','daily','attendance','notes','requests','followups','consents'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
  end loop;
end $$;

-- ---------- row level security ----------
do $$ declare t text; begin
  foreach t in array array['app_users','settings','centres','teachers','teacher_off','batches','combos','students','parents','parent_wards',
                           'timetable','leaves','topics','exams','marks','answer_keys','responses','hw_plans','audit_log',
                           'calendar','daily','attendance','notes','requests','followups','consents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage, select on sequence public.audit_log_id_seq to authenticated;
revoke insert, update, delete on public.app_users, public.audit_log from authenticated;

-- drop every policy so a re-run starts clean
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Every "(select public.x())" below is worked out once per request, not once per row (fast at 5,000 students).
-- A centre rule "admin of centre c" is written as ((select public.is_admin_all()) or c in (select public.my_admin_centres()));
-- a batch rule "admin of the batch's centre" as batch in (select public.my_admin_batches()).
create policy own_or_admin on public.app_users for select using (id = (select auth.uid()) or (select public.is_admin()));
create policy sa_reads on public.audit_log for select using ((select public.is_sa()));

-- master data: every signed-in person reads; admins write (a Centre Admin only for their centre)
create policy read_all on public.settings for select using ((select public.my_role()) is not null);
create policy admin_write on public.settings for all using ((select public.is_admin()))
  with check ((select public.is_admin()) and (key <> 'travel' or (select public.travel_edit_ok())));
create policy read_all on public.centres for select using ((select public.my_role()) is not null);
create policy sa_write on public.centres for all using ((select public.is_sa())) with check ((select public.is_sa()));
create policy read_all on public.teachers for select using ((select public.my_role()) is not null);
create policy admin_write on public.teachers for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read_all on public.batches for select using ((select public.my_role()) is not null);
create policy admin_write on public.batches for all using ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check ((select public.is_admin_all()) or centre in (select public.my_admin_centres()));
create policy read_all on public.combos for select using ((select public.my_role()) is not null);
create policy admin_write on public.combos for all using ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check ((select public.is_admin_all()) or centre in (select public.my_admin_centres()));
create policy read_all on public.timetable for select using ((id = 'live' and (select public.my_role()) is not null) or (select public.is_admin()));
create policy admin_write on public.timetable for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- unavailable times and leave reasons: admins and the teacher; never students or parents
create policy admin_or_self on public.teacher_off for select using ((select public.is_admin()) or ((select public.my_role()) = 'teacher' and teacher_id = (select public.my_ref())));
create policy admin_write on public.teacher_off for all using ((select public.is_admin())) with check ((select public.is_admin()));

create policy admin_or_self on public.leaves for select using ((select public.is_admin()) or ((select public.my_role()) = 'teacher' and teacher_id = (select public.my_ref())));
create policy admin_write on public.leaves for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy teacher_asks on public.leaves for insert with check ((select public.my_role()) = 'teacher' and teacher_id = (select public.my_ref())
  and (status = 'pending' or (status = 'approved' and public.leave_auto(data->>'reason') and coalesce(data->>'applied','') = 'false')));
create policy teacher_cancels on public.leaves for update using ((select public.my_role()) = 'teacher' and teacher_id = (select public.my_ref()) and status = 'pending')
                                                   with check (teacher_id = (select public.my_ref()) and status in ('pending','cancelled'));

-- people: a student row is seen by the student / their parents, the centre's admins, the batch's teachers and a substitute
create policy see on public.students for select using (id in (select public.my_students()) or batch in (select public.my_admin_batches())
  or batch in (select public.my_teacher_batches()) or batch in (select public.my_sub_batches()));
create policy admin_write on public.students for all using (batch in (select public.my_admin_batches())) with check (batch in (select public.my_admin_batches()));
create policy see on public.parents for select using ((select public.is_admin()) or ((select public.my_role()) = 'parent' and id = (select public.my_ref())));
create policy admin_write on public.parents for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy see on public.parent_wards for select using ((select public.is_admin()) or ((select public.my_role()) = 'parent' and parent_id = (select public.my_ref())));
create policy admin_write on public.parent_wards for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- topics covered: admins and teachers read all; learners their batches; the assigned teacher (or an admin) writes
create policy see on public.topics for select using ((select public.is_admin()) or (select public.my_role()) = 'teacher'
  or (batch in (select public.my_batches()) and ((select public.my_role()) <> 'parent' or (select public.vis_on('parentTopics', true)))));
create policy write_admin on public.topics for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy teacher_adds on public.topics for insert with check ((batch, subject) in (select * from public.my_pairs()));
create policy teacher_edits on public.topics for update using ((batch, subject) in (select * from public.my_pairs())) with check ((batch, subject) in (select * from public.my_pairs()));
create policy teacher_removes on public.topics for delete using ((batch, subject) in (select * from public.my_pairs()));

-- exams
create policy see on public.exams for select using (public.exam_visible(batches));
create policy admin_write on public.exams for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- marks: learners only after publish (parents only if the institute shares marks with parents);
-- teachers write only their batch + subject before publish (checked only on the rows they write)
-- (an admin: only the students of their own centre, 2026-12-02; before, a Centre Admin could read every centre's marks)
create policy see on public.marks for select using (
  student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students()))
  or (student_id in (select public.my_students()) and exam_id in (select public.published_exam_ids())
      and ((select public.my_role()) <> 'parent' or (select public.vis_on('parentMarks', true)))));
create policy admin_write on public.marks for all using (student_id in (select public.my_admin_students())) with check (student_id in (select public.my_admin_students()));
create policy teacher_adds on public.marks for insert
  with check (exam_id not in (select public.published_exam_ids()) and (public.student_batch(student_id), subject) in (select * from public.my_pairs()));
create policy teacher_edits on public.marks for update
  using      (exam_id not in (select public.published_exam_ids()) and (public.student_batch(student_id), subject) in (select * from public.my_pairs()))
  with check (exam_id not in (select public.published_exam_ids()) and (public.student_batch(student_id), subject) in (select * from public.my_pairs()));
create policy teacher_removes on public.marks for delete
  using (exam_id not in (select public.published_exam_ids()) and (public.student_batch(student_id), subject) in (select * from public.my_pairs()));

-- answer keys and recorded answers
create policy see on public.answer_keys for select using (
  (select public.is_admin()) or ((select public.my_role()) = 'teacher' and public.exam_visible(public.exam_batches(exam_id)))
  or (exam_id in (select public.published_exam_ids()) and public.exam_visible(public.exam_batches(exam_id))));
create policy write on public.answer_keys for all
  using      ((select public.is_admin()) or ((select public.my_role()) = 'teacher' and public.exam_visible(public.exam_batches(exam_id))))
  with check ((select public.is_admin()) or ((select public.my_role()) = 'teacher' and public.exam_visible(public.exam_batches(exam_id))));
create policy see on public.responses for select using (
  student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students()))
  or (student_id in (select public.my_students()) and exam_id in (select public.published_exam_ids())
      and ((select public.my_role()) <> 'parent' or (select public.vis_on('parentMarks', true)))));
create policy admin_write on public.responses for all using (student_id in (select public.my_admin_students())) with check (student_id in (select public.my_admin_students()));

-- the homework tracker is the student's own; a parent may read it if the institute allows; nobody else
create policy own on public.hw_plans for all using ((select public.my_role()) = 'student' and student_id = (select public.my_ref()))
                                    with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref()));
create policy parent_reads on public.hw_plans for select using ((select public.my_role()) = 'parent' and (select public.parent_hw_allowed())
                                                               and student_id in (select public.my_students()));

-- term calendar: everyone signed in reads; admins write (a holiday only the Super Admin)
create policy read_all on public.calendar for select using ((select public.my_role()) is not null);
create policy admin_write on public.calendar for all using ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check (((select public.is_admin_all()) or centre in (select public.my_admin_centres())) and (data->>'type' <> 'holiday' or (select public.is_sa())));

-- one-day changes: admins and teachers read all; learners only their batches; admins write; the substitute answers
create policy see on public.daily for select using ((select public.is_admin()) or (select public.my_role()) = 'teacher' or batch in (select public.my_batches()));
create policy admin_write on public.daily for all using (batch in (select public.my_admin_batches())) with check (batch in (select public.my_admin_batches()));
create policy sub_answers on public.daily for update using ((select public.my_role()) = 'teacher' and sub_teacher = (select public.my_ref()))
                                                    with check ((select public.my_role()) = 'teacher' and sub_teacher = (select public.my_ref()));

-- attendance: admins of the centre and the batch's teachers (or the substitute); learners use my_attendance()
create policy see on public.attendance for select using (batch in (select public.my_admin_batches())
  or ((select public.my_role()) = 'teacher' and (batch in (select public.my_teacher_batches()) or id in (select public.my_sub_lessons()))));
create policy admin_write on public.attendance for all using (batch in (select public.my_admin_batches())) with check (batch in (select public.my_admin_batches()));
create policy teacher_adds on public.attendance for insert with check (public.att_ok(id, batch, subject, day));
create policy teacher_edits on public.attendance for update using (public.att_ok(id, batch, subject, day)) with check (public.att_ok(id, batch, subject, day));
create policy teacher_removes on public.attendance for delete using (public.att_ok(id, batch, subject, day));

-- posted notices: admins write; people read the ones meant for them
create policy see on public.notes for select using ((select public.is_admin()) or (
  (who = 'all' or (who = 'staff' and (select public.my_role()) = 'teacher') or (who = 'learners' and (select public.my_role()) in ('student','parent')))
  and (centre is null or centre in (select public.my_centres()))
  and (cardinality(batches) = 0 or batches && array(select public.my_batches() union select public.my_teacher_batches()))));
create policy admin_write on public.notes for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- requests: a student (or a parent, for a ward) asks for their own student only, at that student's centre, as 'pending';
-- they may cancel it while it waits (requests_guard); the centre's admins decide
create policy see on public.requests for select using ((select public.is_admin_all()) or centre in (select public.my_admin_centres())
  or student_id in (select public.my_students()));
create policy admin_write on public.requests for all using ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check ((select public.is_admin_all()) or centre in (select public.my_admin_centres()));
create policy learner_asks on public.requests for insert with check ((select public.my_role()) in ('student','parent')
  and student_id in (select public.my_students()) and status = 'pending'
  and centre is not distinct from public.batch_centre(public.student_batch(student_id)));
create policy learner_cancels on public.requests for update using ((select public.my_role()) in ('student','parent') and student_id in (select public.my_students()))
                                                       with check (student_id in (select public.my_students()));

-- follow-ups on the Needs-attention list (calls logged, reminders): admins only
create policy admin_only on public.followups for all using ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check ((select public.is_admin_all()) or centre in (select public.my_admin_centres()));

-- consent: the parent reads and changes their own; admins read
create policy see on public.consents for select using ((select public.is_admin()) or ((select public.my_role()) = 'parent' and parent_id = (select public.my_ref())));
create policy own on public.consents for all using ((select public.my_role()) = 'parent' and parent_id = (select public.my_ref()))
                                     with check ((select public.my_role()) = 'parent' and parent_id = (select public.my_ref()));

-- ---------- functions the app calls ----------
-- a student's or parent's own attendance: one row per recorded lecture of each ward's batch, with the status
-- P present, A absent, L late, N not attending, without the names of anyone else
drop function if exists public.my_attendance();
create or replace function public.my_attendance() returns table(student_id text, id text, day date, batch text, subject text, status text)
language sql stable security definer set search_path = public as $$
  select s.id, a.id, a.day, a.batch, a.subject,
         case when s.id = any(a.absent) then 'A'
              when coalesce(a.data->'late', '[]'::jsonb) @> jsonb_build_array(s.id) then 'L'
              when coalesce(a.data->'na', '[]'::jsonb) @> jsonb_build_array(s.id) then 'N' else 'P' end
  from public.students s join public.attendance a on a.batch = s.batch
  where s.id in (select public.my_students()) and a.day > current_date - 400 $$;

-- attendance before a date, counted per student (Present, Absent, Late, Not attending): admins and teachers load only
-- the last weeks of attendance and get the rest of the term as these counts. Only students the caller may see.
create or replace function public.att_summary(before date) returns table(student_id text, p int, a int, l int, n int)
language sql stable security definer set search_path = public as $$
  with mine as (select id from public.batches where id in (select public.my_admin_batches()) or id in (select public.my_teacher_batches())),
  rows as (select s.id as sid, case when s.id = any(a.absent) then 'A'
                                    when coalesce(a.data->'late', '[]'::jsonb) @> jsonb_build_array(s.id) then 'L'
                                    when coalesce(a.data->'na', '[]'::jsonb) @> jsonb_build_array(s.id) then 'N' else 'P' end as st
           from public.attendance a join public.students s on s.batch = a.batch
           where a.batch in (select id from mine) and a.day < before and a.day > current_date - 400)
  select sid, count(*) filter (where st = 'P')::int, count(*) filter (where st = 'A')::int,
         count(*) filter (where st = 'L')::int, count(*) filter (where st = 'N')::int from rows group by sid $$;

-- results statistics for a published exam, without other students' names or marks, only to people who may see the exam.
-- Learners get what the institute's switches allow ('rules' -> vis): with the batch comparison on, per subject the average
-- and the highest, the average and highest total and the top-25% line (for the band); with ranks on, every total.
create or replace function public.exam_stats(e text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ex public.exams; subs jsonb; res jsonb; r text := public.my_role(); avg_on boolean := true; rank_on boolean := true;
begin
  select * into ex from public.exams where id = e;
  if ex.id is null or not ex.published or not public.exam_visible(ex.batches) then return null; end if;
  if r in ('student','parent') then
    if r = 'parent' and not public.vis_on('parentMarks', true) then return null; end if;
    avg_on := public.vis_on(r || 'ClassAvg', true); rank_on := public.vis_on(r || 'Rank', false);
  end if;
  subs := ex.data->'subjects';
  with m as (select mk.* from public.marks mk join public.students s on s.id = mk.student_id
             where mk.exam_id = e and s.batch = any(ex.batches) and coalesce(s.data->>'status','active') <> 'left'),
       per as (select student_id, count(*) filter (where value <> 'AB') as n_written, count(*) as n_rows,
                      sum(case when value = 'AB' then 0 else value::numeric end) as tot from m group by student_id),
       full_ as (select tot from per where n_rows = jsonb_array_length(subs) and n_written > 0)
  select jsonb_build_object(
    'sub', case when avg_on then coalesce((select jsonb_object_agg(subject, jsonb_build_object('avg', a, 'top', t))
                     from (select subject, round(avg(value::numeric), 2) a, max(value::numeric) t
                           from m where value <> 'AB' group by subject) q), '{}'::jsonb) else '{}'::jsonb end,
    'n', (select count(*) from full_),
    'avg', case when avg_on then (select round(avg(tot), 2) from full_) end,
    'top', case when avg_on then (select max(tot) from full_) end,
    'q75', case when avg_on then (select tot from (select tot, row_number() over (order by tot desc) rn, count(*) over () c from full_) z
                                  where rn = greatest(ceil(c / 4.0)::int, 1)) end,
    'totals', case when rank_on then coalesce((select jsonb_agg(tot order by tot desc) from full_), '[]'::jsonb) else '[]'::jsonb end)
  into res;
  return res;
end $$;

-- the app calls this after a successful password change
create or replace function public.password_changed() returns void language sql security definer set search_path = public as
$$ update public.app_users set must_change_password = false where id = auth.uid() $$;

-- functions are callable by everyone by default (and Supabase grants anon on new functions): not signed in = no functions
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('me','my_role','my_ref','is_sa','is_admin_for','is_admin','batch_centre',
             'teacher_pairs','my_teacher_batches','teaches','my_students','my_batches','student_batch','exam_batches','travel_edit_ok',
             'can_see_student','exam_visible','exam_published','parent_hw_allowed','exam_stats','password_changed','audit',
             'my_centres','subs_for','att_ok','leave_auto','daily_guard','my_attendance','subs_batch','vis_on','requests_guard',
             'is_admin_all','my_admin_centres','my_admin_batches','my_sub_lessons','my_sub_batches','my_teacher_students',
             'published_exam_ids','my_pairs','att_summary','my_admin_students') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
