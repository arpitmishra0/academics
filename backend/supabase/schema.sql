-- =====================================================================
-- Student Portal database (Supabase / PostgreSQL 15+)
-- Run once: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: tables use IF NOT EXISTS, functions/policies are replaced.
--
-- Security model (Row Level Security):
--   student : sees own profile, own class's tests and timetable, and ONLY
--             their own results/answers, and only after a teacher publishes.
--   teacher : sees and edits classes listed for them in teacher_classes.
--   parent  : one login; sees each linked child exactly as that child does (v4).
--   admin   : everything. Accounts are created with backend/admin/admin_tool.py
--             (service key, run on the office PC), never from the app.
-- Answer keys and results are written only through the RPC functions at the
-- bottom, which check permissions and re-mark everyone automatically.
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.classes (
  id      text primary key,                 -- e.g. 'XII-B-SCI-2026'
  name    text not null,                    -- e.g. 'XII-B · Science'
  session text
);

create table if not exists public.subjects (
  name text primary key,
  sort int  not null default 0
);

create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  login_id             text not null unique,             -- STU26012 / TCH001 (upper case)
  name                 text not null,
  role                 text not null check (role in ('student','teacher','admin')),
  must_change_password boolean not null default true,
  created_at           timestamptz not null default now()
);

create table if not exists public.students (
  id         uuid primary key references public.profiles(id) on delete cascade,
  class_id   text not null references public.classes(id),
  roll       int,
  attendance numeric(5,2)
);

create table if not exists public.teacher_classes (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id   text not null references public.classes(id) on delete cascade,
  primary key (teacher_id, class_id)
);

create table if not exists public.tests (
  id                text primary key default replace(gen_random_uuid()::text, '-', ''),
  class_id          text not null references public.classes(id),
  name              text not null,
  test_date         date not null default current_date,
  scheme            jsonb not null default '{"c":4,"w":-1,"u":0}',   -- marks for correct / wrong / unattempted
  key_published     boolean not null default false,
  results_published boolean not null default false,
  results_file      text,
  results_at        timestamptz,
  created_by        uuid default auth.uid(),
  created_at        timestamptz not null default now()
);

create table if not exists public.questions (
  test_id  text not null references public.tests(id) on delete cascade,
  q_no     int  not null check (q_no > 0),
  subject  text not null,
  question text not null,
  options  jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  answer   int  not null check (answer between 0 and 3),            -- 0=A .. 3=D
  solution jsonb not null default '[]',                              -- array of steps
  primary key (test_id, q_no)
);

create table if not exists public.responses (           -- one row per line of the online-test sheet
  test_id    text not null references public.tests(id) on delete cascade,
  row_no     int  not null,
  student_id uuid references public.students(id) on delete set null,   -- null = no app account
  label      text not null,                                            -- ID / roll / name as in the sheet
  name       text,
  answers    jsonb not null default '[]',                              -- [0..3 | null] per question
  primary key (test_id, row_no)
);
create index if not exists responses_student_idx on public.responses(student_id);
create unique index if not exists responses_one_per_student on public.responses(test_id, student_id) where student_id is not null;

create table if not exists public.results (             -- filled by remark(), never by hand
  test_id    text not null references public.tests(id) on delete cascade,
  row_no     int  not null,
  student_id uuid references public.students(id) on delete set null,
  label      text not null,
  name       text,
  total      numeric not null,
  by_subject jsonb   not null,
  correct    int not null,
  wrong      int not null,
  skipped    int not null,
  rank       int not null,
  primary key (test_id, row_no)
);
create index if not exists results_student_idx on public.results(student_id);

create table if not exists public.test_stats (          -- class-level numbers students may see
  test_id        text primary key references public.tests(id) on delete cascade,
  size           int     not null,
  max_total      numeric not null,
  avg_total      numeric not null,
  top_total      numeric not null,
  max_by_subject jsonb   not null,
  avg_by_subject jsonb   not null
);

create table if not exists public.timetable (
  class_id   text not null references public.classes(id) on delete cascade,
  day        text not null check (day in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  period     int  not null,
  start_time text not null,                 -- '08:00'
  end_time   text not null,
  subject    text not null,                 -- 'Break' for breaks
  primary key (class_id, day, period)
);

create table if not exists public.audit_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  actor   uuid default auth.uid(),
  action  text not null,
  details jsonb
);

-- ---------- Admin additions (v2) ----------
alter table public.profiles add column if not exists active boolean not null default true;
alter table public.tests    add column if not exists max_marks numeric;   -- per subject, for written (offline) tests

create table if not exists public.manual_marks (      -- marks typed or uploaded by the admin for written tests
  test_id    text not null references public.tests(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject    text not null,
  marks      numeric not null,
  primary key (test_id, student_id, subject)
);

create table if not exists public.app_settings (
  key   text primary key,
  value jsonb not null
);
insert into public.app_settings (key, value) values ('teachers_can_publish', 'true') on conflict (key) do nothing;

-- ---------- Batches and exam types (v3) ----------
-- A class (e.g. XII Science 2026) has batches (Morning A, Evening B ...). A student is in ONE batch at a time
-- and can be moved (promoted); old results stay theirs. An exam is for the whole class (batch_ids null) or for
-- chosen batches of that class. kind: online (test site sheet), omr (scanner sheet), written (marks typed in).
create table if not exists public.batches (
  id       text primary key,                 -- e.g. 'XII26-MA'
  class_id text not null references public.classes(id) on delete cascade,
  name     text not null                     -- e.g. 'Morning A'
);
alter table public.students   add column if not exists batch_id text references public.batches(id);
alter table public.tests      add column if not exists kind text not null default 'online';
alter table public.tests      add column if not exists batch_ids text[];
alter table public.results    add column if not exists batch_id text;
alter table public.results    add column if not exists batch_rank int;
alter table public.test_stats add column if not exists batch_sizes jsonb not null default '{}';
alter table public.timetable  add column if not exists batch_id text not null default '';   -- '' = whole class
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tests_kind_check') then
    alter table public.tests add constraint tests_kind_check check (kind in ('online','omr','written'));
  end if;
  if exists (select 1 from pg_constraint where conname = 'timetable_pkey' and array_length(conkey, 1) = 3) then
    alter table public.timetable drop constraint timetable_pkey;
    alter table public.timetable add primary key (class_id, batch_id, day, period);
  end if;
end $$;

create table if not exists public.batch_history (     -- every move between batches
  id         bigint generated always as identity primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  from_batch text,
  to_batch   text not null,
  moved_at   timestamptz not null default now(),
  moved_by   uuid default auth.uid()
);

-- A student's class always follows their batch
create or replace function public.students_sync_class() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.batch_id is not null then
    select class_id into new.class_id from public.batches where id = new.batch_id;
    if new.class_id is null then raise exception 'Batch % does not exist', new.batch_id; end if;
  end if;
  return new;
end $$;
drop trigger if exists students_sync_class on public.students;
create trigger students_sync_class before insert or update on public.students
  for each row execute function public.students_sync_class();

-- An exam's batches must belong to the exam's class
create or replace function public.tests_check_batches() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.batch_ids is not null and cardinality(new.batch_ids) = 0 then new.batch_ids := null; end if;
  if new.batch_ids is not null and exists (
       select 1 from unnest(new.batch_ids) b
       where not exists (select 1 from public.batches x where x.id = b and x.class_id = new.class_id)) then
    raise exception 'Every batch of an exam must belong to its class';
  end if;
  return new;
end $$;
drop trigger if exists tests_check_batches on public.tests;
create trigger tests_check_batches before insert or update on public.tests
  for each row execute function public.tests_check_batches();

-- ---------- Helper functions (used inside policies) ----------
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active   -- deactivated accounts get no role
$$;

create or replace function public.my_class() returns text
language sql stable security definer set search_path = public as $$
  select s.class_id from public.students s join public.profiles p on p.id = s.id
   where s.id = auth.uid() and p.active
$$;

create or replace function public.my_batch() returns text
language sql stable security definer set search_path = public as $$
  select s.batch_id from public.students s join public.profiles p on p.id = s.id
   where s.id = auth.uid() and p.active
$$;

-- Can the signed-in student see this exam? Yes if it is for their class and batch, or they have a result in it
-- (so results from before a promotion stay visible).
create or replace function public.sees_test(p_test text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'student', false) and exists (
    select 1 from public.tests t where t.id = p_test and (
         (t.class_id = public.my_class() and (t.batch_ids is null or public.my_batch() = any (t.batch_ids)))
      or exists (select 1 from public.results r where r.test_id = t.id and r.student_id = auth.uid())))
$$;

create or replace function public.can_manage(p_class text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'admin', false)
      or exists (select 1 from public.teacher_classes where teacher_id = auth.uid() and class_id = p_class)
$$;

-- ---------- Row Level Security ----------
alter table public.classes         enable row level security;
alter table public.subjects        enable row level security;
alter table public.profiles        enable row level security;
alter table public.students        enable row level security;
alter table public.teacher_classes enable row level security;
alter table public.tests           enable row level security;
alter table public.questions       enable row level security;
alter table public.responses       enable row level security;
alter table public.results         enable row level security;
alter table public.test_stats      enable row level security;
alter table public.timetable       enable row level security;
alter table public.audit_log       enable row level security;

drop policy if exists classes_read  on public.classes;
drop policy if exists classes_admin on public.classes;
create policy classes_read  on public.classes for select to authenticated using (true);
create policy classes_admin on public.classes for all    to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

drop policy if exists subjects_read  on public.subjects;
drop policy if exists subjects_admin on public.subjects;
create policy subjects_read  on public.subjects for select to authenticated using (true);
create policy subjects_admin on public.subjects for all    to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.app_role() = 'admin'
  or exists (select 1 from public.students s where s.id = profiles.id and public.can_manage(s.class_id))
);

drop policy if exists students_read on public.students;
create policy students_read on public.students for select to authenticated
  using (id = auth.uid() or public.can_manage(class_id));

drop policy if exists tc_read on public.teacher_classes;
create policy tc_read on public.teacher_classes for select to authenticated
  using (teacher_id = auth.uid() or public.app_role() = 'admin');

drop policy if exists tests_read   on public.tests;
drop policy if exists tests_insert on public.tests;
drop policy if exists tests_update on public.tests;
drop policy if exists tests_delete on public.tests;
create policy tests_read   on public.tests for select to authenticated using (public.can_manage(class_id) or public.sees_test(id));
create policy tests_insert on public.tests for insert to authenticated with check (public.can_manage(class_id));
create policy tests_update on public.tests for update to authenticated using (public.can_manage(class_id)) with check (public.can_manage(class_id));
create policy tests_delete on public.tests for delete to authenticated using (public.can_manage(class_id));

drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions for select to authenticated using (
  exists (select 1 from public.tests t where t.id = questions.test_id
          and (public.can_manage(t.class_id) or (t.key_published and public.sees_test(t.id))))
);

drop policy if exists responses_read on public.responses;
create policy responses_read on public.responses for select to authenticated using (
  exists (select 1 from public.tests t where t.id = responses.test_id
          and (public.can_manage(t.class_id) or (responses.student_id = auth.uid() and t.results_published)))
);

drop policy if exists results_read on public.results;
create policy results_read on public.results for select to authenticated using (
  exists (select 1 from public.tests t where t.id = results.test_id
          and (public.can_manage(t.class_id) or (results.student_id = auth.uid() and t.results_published)))
);

drop policy if exists stats_read on public.test_stats;
create policy stats_read on public.test_stats for select to authenticated using (
  exists (select 1 from public.tests t where t.id = test_stats.test_id
          and (public.can_manage(t.class_id) or (t.results_published and public.sees_test(t.id))))
);

drop policy if exists timetable_read  on public.timetable;
drop policy if exists timetable_write on public.timetable;
create policy timetable_read  on public.timetable for select to authenticated using (
  public.can_manage(class_id) or (class_id = public.my_class() and (batch_id = '' or batch_id = public.my_batch())));
create policy timetable_write on public.timetable for all    to authenticated using (public.can_manage(class_id)) with check (public.can_manage(class_id));

drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using (public.app_role() = 'admin');

alter table public.manual_marks enable row level security;
alter table public.app_settings enable row level security;
drop policy if exists manual_read on public.manual_marks;
create policy manual_read on public.manual_marks for select to authenticated using (
  exists (select 1 from public.tests t where t.id = manual_marks.test_id and public.can_manage(t.class_id))
);
drop policy if exists settings_read  on public.app_settings;
drop policy if exists settings_admin on public.app_settings;
create policy settings_read  on public.app_settings for select to authenticated using (public.app_role() in ('teacher','admin'));
create policy settings_admin on public.app_settings for all    to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');
alter table public.batches       enable row level security;
alter table public.batch_history enable row level security;
drop policy if exists batches_read  on public.batches;
drop policy if exists batches_admin on public.batches;
create policy batches_read  on public.batches for select to authenticated using (true);
create policy batches_admin on public.batches for all    to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');
drop policy if exists history_read on public.batch_history;
create policy history_read on public.batch_history for select to authenticated using (student_id = auth.uid() or public.app_role() = 'admin');
-- questions / responses / results / test_stats / audit_log / batch_history have no write policies:
-- they change only through the functions below.

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- ---------- Marking (internal) ----------
create or replace function public.remark(p_test text) returns void
language plpgsql security definer set search_path = public as $$
declare v_sc jsonb; v_c numeric; v_w numeric; v_u numeric;
begin
  select scheme into v_sc from public.tests where id = p_test;
  v_c := coalesce((v_sc->>'c')::numeric, 4);
  v_w := coalesce((v_sc->>'w')::numeric, -1);
  v_u := coalesce((v_sc->>'u')::numeric, 0);

  delete from public.results    where test_id = p_test;
  delete from public.test_stats where test_id = p_test;

  -- Written test: marks entered by the admin, max_marks per subject
  if exists (select 1 from public.manual_marks where test_id = p_test) then
    with per_row as (
      select m.student_id, sum(m.marks) as total, jsonb_object_agg(m.subject, m.marks) as by_subject
      from public.manual_marks m where m.test_id = p_test group by m.student_id
    )
    insert into public.results (test_id, row_no, student_id, label, name, total, by_subject, correct, wrong, skipped, rank)
    select p_test, row_number() over (order by pr.total desc, p.login_id), pr.student_id, p.login_id, p.name,
           pr.total, pr.by_subject, 0, 0, 0, rank() over (order by pr.total desc)
    from per_row pr join public.profiles p on p.id = pr.student_id;

    insert into public.test_stats (test_id, size, max_total, avg_total, top_total, max_by_subject, avg_by_subject)
    select p_test,
           (select count(*) from public.results where test_id = p_test),
           (select count(distinct subject) from public.manual_marks where test_id = p_test)
             * coalesce((select max_marks from public.tests where id = p_test), 100),
           (select round(avg(total), 2) from public.results where test_id = p_test),
           (select max(total) from public.results where test_id = p_test),
           (select jsonb_object_agg(subject, coalesce((select max_marks from public.tests where id = p_test), 100))
              from (select distinct subject from public.manual_marks where test_id = p_test) s),
           (select jsonb_object_agg(subject, a)
              from (select subject, round(avg(marks), 1) as a from public.manual_marks where test_id = p_test group by subject) s);
    perform public.rank_batches(p_test);
    return;
  end if;

  if not exists (select 1 from public.responses where test_id = p_test)
     or not exists (select 1 from public.questions where test_id = p_test) then
    return;
  end if;

  with marked as (
    select r.row_no, q.subject,
           case when jsonb_typeof(r.answers -> (q.q_no - 1)) is distinct from 'number' then 'u'
                when (r.answers ->> (q.q_no - 1))::int = q.answer then 'c'
                else 'w' end as k
    from public.responses r
    join public.questions q on q.test_id = r.test_id
    where r.test_id = p_test
  ), per_sub as (
    select row_no, subject,
           sum(case k when 'c' then v_c when 'w' then v_w else v_u end) as pts,
           count(*) filter (where k = 'c') as nc,
           count(*) filter (where k = 'w') as nw,
           count(*) filter (where k = 'u') as nu
    from marked group by row_no, subject
  ), per_row as (
    select row_no, sum(pts) as total, jsonb_object_agg(subject, pts) as by_subject,
           sum(nc)::int as nc, sum(nw)::int as nw, sum(nu)::int as nu
    from per_sub group by row_no
  )
  insert into public.results (test_id, row_no, student_id, label, name, total, by_subject, correct, wrong, skipped, rank)
  select p_test, pr.row_no, r.student_id, r.label, r.name, pr.total, pr.by_subject, pr.nc, pr.nw, pr.nu,
         rank() over (order by pr.total desc)
  from per_row pr
  join public.responses r on r.test_id = p_test and r.row_no = pr.row_no;

  insert into public.test_stats (test_id, size, max_total, avg_total, top_total, max_by_subject, avg_by_subject)
  select p_test,
         (select count(*) from public.results where test_id = p_test),
         (select count(*) from public.questions where test_id = p_test) * v_c,
         (select round(avg(total), 2) from public.results where test_id = p_test),
         (select max(total) from public.results where test_id = p_test),
         (select jsonb_object_agg(subject, n * v_c)
            from (select subject, count(*) as n from public.questions where test_id = p_test group by subject) s),
         (select jsonb_object_agg(k, a)
            from (select e.k, round(avg(e.v::numeric), 1) as a
                    from public.results res, jsonb_each_text(res.by_subject) as e(k, v)
                   where res.test_id = p_test group by e.k) s);
  perform public.rank_batches(p_test);
end $$;

-- Batch of each result (the student's batch when marked), rank within that batch, batch sizes
create or replace function public.rank_batches(p_test text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.results r set batch_id = s.batch_id
    from public.students s where r.test_id = p_test and s.id = r.student_id;
  update public.results r set batch_rank = x.br
    from (select row_no, rank() over (partition by batch_id order by total desc) as br
            from public.results where test_id = p_test and batch_id is not null) x
   where r.test_id = p_test and r.row_no = x.row_no;
  update public.test_stats set batch_sizes = coalesce(
    (select jsonb_object_agg(batch_id, n) from
       (select batch_id, count(*) as n from public.results where test_id = p_test and batch_id is not null group by batch_id) b),
    '{}'::jsonb)
   where test_id = p_test;
end $$;

create or replace function public.require_manage(p_test text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_class text;
begin
  select class_id into v_class from public.tests where id = p_test;
  if v_class is null then raise exception 'Test % not found', p_test using errcode = 'P0002'; end if;
  if not public.can_manage(v_class) then raise exception 'You do not teach this class' using errcode = '42501'; end if;
  return v_class;
end $$;

-- ---------- RPC functions called by the app ----------
-- Replace a test's answer key. p_questions = [{s, q, o:[4], a:0..3, sol:[...]}, ...]
create or replace function public.save_key(p_test text, p_questions jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage(p_test);
  delete from public.questions where test_id = p_test;
  insert into public.questions (test_id, q_no, subject, question, options, answer, solution)
  select p_test, e.ord::int, e.q->>'s', e.q->>'q', e.q->'o', (e.q->>'a')::int, coalesce(e.q->'sol', '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_questions, '[]'::jsonb)) with ordinality as e(q, ord);
  perform public.remark(p_test);
  insert into public.audit_log (action, details)
  values ('save_key', jsonb_build_object('test', p_test, 'questions', jsonb_array_length(coalesce(p_questions, '[]'::jsonb))));
end $$;

-- Replace a test's imported answer sheet. p_rows = [{student_id|null, label, name, answers:[...]}, ...]
create or replace function public.save_results(p_test text, p_scheme jsonb, p_file text, p_rows jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_class text;
begin
  v_class := public.require_manage(p_test);
  update public.tests set scheme = coalesce(p_scheme, scheme), results_file = p_file, results_at = now() where id = p_test;
  delete from public.manual_marks where test_id = p_test;    -- an online sheet replaces typed marks
  delete from public.responses where test_id = p_test;
  insert into public.responses (test_id, row_no, student_id, label, name, answers)
  select p_test, e.ord::int,
         (select s.id from public.students s where s.id = nullif(e.r->>'student_id', '')::uuid and s.class_id = v_class),
         coalesce(nullif(e.r->>'label', ''), 'Row ' || e.ord), e.r->>'name', coalesce(e.r->'answers', '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) with ordinality as e(r, ord);
  perform public.remark(p_test);
  insert into public.audit_log (action, details)
  values ('save_results', jsonb_build_object('test', p_test, 'file', p_file, 'rows', jsonb_array_length(coalesce(p_rows, '[]'::jsonb))));
end $$;

create or replace function public.set_scheme(p_test text, p_scheme jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage(p_test);
  update public.tests set scheme = p_scheme where id = p_test;
  perform public.remark(p_test);
  insert into public.audit_log (action, details) values ('set_scheme', jsonb_build_object('test', p_test, 'scheme', p_scheme));
end $$;

create or replace function public.clear_results(p_test text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage(p_test);
  delete from public.responses where test_id = p_test;
  delete from public.manual_marks where test_id = p_test;
  update public.tests set results_file = null, results_at = null, results_published = false where id = p_test;
  perform public.remark(p_test);
  insert into public.audit_log (action, details) values ('clear_results', jsonb_build_object('test', p_test));
end $$;

-- Publish / unpublish. Pass null to leave a flag unchanged.
create or replace function public.set_publish(p_test text, p_key boolean, p_results boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage(p_test);
  if public.app_role() <> 'admin'
     and not coalesce((select (value #>> '{}')::boolean from public.app_settings where key = 'teachers_can_publish'), true) then
    raise exception 'Only the admin can publish or hide. Ask the admin.' using errcode = '42501';
  end if;
  update public.tests
     set key_published = coalesce(p_key, key_published),
         results_published = coalesce(p_results, results_published)
   where id = p_test;
  insert into public.audit_log (action, details)
  values ('set_publish', jsonb_build_object('test', p_test, 'key', p_key, 'results', p_results));
end $$;

-- Called by the app after a user sets their own password on first login.
create or replace function public.password_changed() returns void
language sql security definer set search_path = public as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

revoke execute on function public.remark(text)         from public;
revoke execute on function public.require_manage(text) from public;
revoke execute on function public.save_key(text, jsonb)                       from public, anon;
revoke execute on function public.save_results(text, jsonb, text, jsonb)      from public, anon;
revoke execute on function public.set_scheme(text, jsonb)                     from public, anon;
revoke execute on function public.clear_results(text)                         from public, anon;
revoke execute on function public.set_publish(text, boolean, boolean)         from public, anon;
revoke execute on function public.password_changed()                          from public, anon;
grant  execute on function public.save_key(text, jsonb)                       to authenticated;
grant  execute on function public.save_results(text, jsonb, text, jsonb)      to authenticated;
grant  execute on function public.set_scheme(text, jsonb)                     to authenticated;
grant  execute on function public.clear_results(text)                         to authenticated;
grant  execute on function public.set_publish(text, boolean, boolean)         to authenticated;
grant  execute on function public.password_changed()                          to authenticated;
grant  execute on function public.app_role(), public.my_class(), public.can_manage(text) to authenticated;

-- ---------- Admin functions (v2) ----------
-- Logins themselves (create, reset password, deactivate) need the auth service and live in the
-- Edge Function backend/supabase/functions/admin-users. Everything else the admin does is here.
create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(), '') <> 'admin' then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;
end $$;

-- Written-test marks for a whole test. p_rows = [{student_id, marks:{Physics: 56, ...}}, ...]
create or replace function public.save_marks(p_test text, p_max numeric, p_rows jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_class text;
begin
  v_class := public.require_manage(p_test);
  if p_max is null or p_max <= 0 then raise exception 'Maximum marks must be more than 0'; end if;
  update public.tests set max_marks = p_max, results_file = 'Marks entered by admin', results_at = now() where id = p_test;
  delete from public.responses    where test_id = p_test;
  delete from public.manual_marks where test_id = p_test;
  insert into public.manual_marks (test_id, student_id, subject, marks)
  select p_test, s.id, kv.key, kv.value::numeric
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r
  join public.students s on s.id = nullif(r->>'student_id', '')::uuid and s.class_id = v_class
  cross join jsonb_each_text(coalesce(r->'marks', '{}'::jsonb)) kv
  where kv.value ~ '^-?[0-9]+(\.[0-9]+)?$';
  if exists (select 1 from public.manual_marks where test_id = p_test and (marks < 0 or marks > p_max)) then
    raise exception 'Marks must be between 0 and %', p_max;
  end if;
  perform public.remark(p_test);
  insert into public.audit_log (action, details)
  values ('save_marks', jsonb_build_object('test', p_test, 'max', p_max, 'students', jsonb_array_length(coalesce(p_rows, '[]'::jsonb))));
end $$;

-- Edit a student. p_batch = their batch (null = keep). Changing it is a promotion/move and is recorded.
drop function if exists public.admin_update_student(uuid, text, text, int, numeric);
create function public.admin_update_student(p_id uuid, p_name text, p_batch text, p_roll int, p_attendance numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  perform public.require_admin();
  if p_attendance is not null and (p_attendance < 0 or p_attendance > 100) then raise exception 'Attendance must be 0 to 100'; end if;
  if p_batch is not null and not exists (select 1 from public.batches where id = p_batch) then raise exception 'No such batch'; end if;
  update public.profiles set name = coalesce(nullif(trim(p_name), ''), name) where id = p_id and role = 'student';
  if not found then raise exception 'No such student'; end if;
  select batch_id into v_old from public.students where id = p_id;
  update public.students set batch_id = coalesce(p_batch, batch_id), roll = p_roll, attendance = p_attendance where id = p_id;
  if p_batch is not null and v_old is distinct from p_batch then
    insert into public.batch_history (student_id, from_batch, to_batch) values (p_id, v_old, p_batch);
  end if;
  insert into public.audit_log (action, details)
  values ('update_student', jsonb_build_object('student', p_id, 'batch', p_batch, 'from_batch', v_old, 'roll', p_roll, 'attendance', p_attendance));
end $$;

create or replace function public.admin_set_staff(p_id uuid, p_name text, p_role text, p_classes text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if p_role not in ('teacher', 'admin') then raise exception 'Role must be teacher or admin'; end if;
  if p_id = auth.uid() and p_role <> 'admin' then raise exception 'You cannot remove your own admin role'; end if;
  update public.profiles set name = coalesce(nullif(trim(p_name), ''), name), role = p_role
   where id = p_id and role in ('teacher', 'admin');
  if not found then raise exception 'No such staff member'; end if;
  delete from public.teacher_classes where teacher_id = p_id;
  insert into public.teacher_classes (teacher_id, class_id)
  select p_id, c from unnest(coalesce(p_classes, '{}')) c where exists (select 1 from public.classes where id = c);
  insert into public.audit_log (action, details)
  values ('update_staff', jsonb_build_object('staff', p_id, 'role', p_role, 'classes', p_classes));
end $$;

revoke execute on function public.require_admin()                                         from public;
revoke execute on function public.save_marks(text, numeric, jsonb)                        from public, anon;
revoke execute on function public.admin_update_student(uuid, text, text, int, numeric)    from public, anon;
revoke execute on function public.admin_set_staff(uuid, text, text, text[])               from public, anon;
grant  execute on function public.save_marks(text, numeric, jsonb)                        to authenticated;
grant  execute on function public.admin_update_student(uuid, text, text, int, numeric)    to authenticated;
grant  execute on function public.admin_set_staff(uuid, text, text, text[])               to authenticated;
grant  select, insert, update, delete on public.manual_marks, public.app_settings to authenticated;
revoke all on public.manual_marks, public.app_settings from anon;
revoke execute on function public.rank_batches(text) from public;
grant  execute on function public.my_batch(), public.sees_test(text) to authenticated;
grant  select, insert, update, delete on public.batches, public.batch_history to authenticated;
revoke all on public.batches, public.batch_history from anon;

-- ---------- Parents and their children (v4) ----------
-- A parent has ONE login (their mobile number) and can link any number of children. For each linked child the
-- parent sees exactly what that child sees (own results only after publishing), and nothing about other students.
-- Three ways to link a child, all through the functions below (no direct writes):
--   1. Student ID + date of birth, and the parent's mobile must be one the office recorded for that child.
--      (An OTP step that proves the parent owns the mobile needs an SMS provider in Supabase Auth; see docs.)
--   2. A one-time code the office gives out, valid 7 days.
--   3. A request with the child's details that the admin approves or rejects.
-- Five wrong tries in 24 hours lock linking for that parent. Every link is audit-logged and the child's other
-- linked parents get a notification.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','teacher','admin','parent'));
alter table public.profiles add column if not exists phone text;                          -- parents: mobile number
alter table public.students add column if not exists dob date;
alter table public.students add column if not exists parent_phones text[] not null default '{}';  -- given at admission

create table if not exists public.parent_children (
  parent_id  uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  method     text not null check (method in ('id','code','request','admin')),
  linked_at  timestamptz not null default now(),
  linked_by  uuid default auth.uid(),
  primary key (parent_id, student_id)
);
create index if not exists parent_children_student_idx on public.parent_children(student_id);

create table if not exists public.link_codes (
  code       text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by    uuid references public.profiles(id) on delete set null,
  used_at    timestamptz
);

create table if not exists public.link_requests (
  id            bigint generated always as identity primary key,
  parent_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  student_login text,
  child_name    text not null,
  class_text    text,
  note          text,
  status        text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  student_id    uuid references public.students(id) on delete set null,
  reason        text,
  decided_by    uuid,
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists public.link_attempts (
  id        bigint generated always as identity primary key,
  parent_id uuid not null,
  at        timestamptz not null default now(),
  ok        boolean not null
);
create index if not exists link_attempts_parent_idx on public.link_attempts(parent_id, at);

create table if not exists public.notifications (
  id      bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at      timestamptz not null default now(),
  body    text not null,
  read    boolean not null default false
);
create index if not exists notifications_user_idx on public.notifications(user_id, at desc);

-- Last 10 digits of a phone number, or null
create or replace function public.norm_phone(p text) returns text
language sql immutable set search_path = public as $$
  select case when length(d) >= 10 then right(d, 10) end
    from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

-- Is this student an active child linked to the signed-in parent?
create or replace function public.is_my_child(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'parent', false) and exists (
    select 1 from public.parent_children pc join public.profiles p on p.id = pc.student_id and p.active
     where pc.parent_id = auth.uid() and pc.student_id = p_student)
$$;

create or replace function public.is_me_or_child(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_student is not null and (p_student = auth.uid() or public.is_my_child(p_student))
$$;

-- Can this student see this exam? (their class and batch, or they have a result in it)
create or replace function public.student_sees_test(p_student uuid, p_test text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tests t join public.students s on s.id = p_student
     where t.id = p_test and (
          (t.class_id = s.class_id and (t.batch_ids is null or s.batch_id = any (t.batch_ids)))
       or exists (select 1 from public.results r where r.test_id = t.id and r.student_id = p_student)))
$$;

-- Replaces the v3 version: a student sees their own exams, a parent sees each linked child's exams.
create or replace function public.sees_test(p_test text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.app_role()
    when 'student' then public.student_sees_test(auth.uid(), p_test)
    when 'parent'  then exists (
      select 1 from public.parent_children pc join public.profiles p on p.id = pc.student_id and p.active
       where pc.parent_id = auth.uid() and public.student_sees_test(pc.student_id, p_test))
    else false end
$$;

-- Parents read what their children can read
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.app_role() = 'admin'
  or public.is_my_child(id)
  or exists (select 1 from public.students s where s.id = profiles.id and public.can_manage(s.class_id))
);
drop policy if exists students_read on public.students;
create policy students_read on public.students for select to authenticated
  using (id = auth.uid() or public.is_my_child(id) or public.can_manage(class_id));
drop policy if exists responses_read on public.responses;
create policy responses_read on public.responses for select to authenticated using (
  exists (select 1 from public.tests t where t.id = responses.test_id
          and (public.can_manage(t.class_id) or (public.is_me_or_child(responses.student_id) and t.results_published)))
);
drop policy if exists results_read on public.results;
create policy results_read on public.results for select to authenticated using (
  exists (select 1 from public.tests t where t.id = results.test_id
          and (public.can_manage(t.class_id) or (public.is_me_or_child(results.student_id) and t.results_published)))
);
drop policy if exists timetable_read on public.timetable;
create policy timetable_read on public.timetable for select to authenticated using (
  public.can_manage(class_id)
  or (class_id = public.my_class() and (batch_id = '' or batch_id = public.my_batch()))
  or (coalesce(public.app_role() = 'parent', false) and exists (
        select 1 from public.parent_children pc
          join public.students s on s.id = pc.student_id
          join public.profiles p on p.id = s.id and p.active
         where pc.parent_id = auth.uid() and s.class_id = timetable.class_id
           and (timetable.batch_id = '' or timetable.batch_id = s.batch_id)))
);
drop policy if exists history_read on public.batch_history;
create policy history_read on public.batch_history for select to authenticated
  using (public.is_me_or_child(student_id) or public.app_role() = 'admin');

alter table public.parent_children enable row level security;
alter table public.link_codes      enable row level security;
alter table public.link_requests   enable row level security;
alter table public.link_attempts   enable row level security;
alter table public.notifications   enable row level security;
drop policy if exists pc_read on public.parent_children;
create policy pc_read on public.parent_children for select to authenticated
  using (parent_id = auth.uid() or public.app_role() = 'admin');
drop policy if exists codes_read on public.link_codes;
create policy codes_read on public.link_codes for select to authenticated using (public.app_role() = 'admin');
drop policy if exists requests_read on public.link_requests;
create policy requests_read on public.link_requests for select to authenticated
  using (parent_id = auth.uid() or public.app_role() = 'admin');
drop policy if exists attempts_read on public.link_attempts;
create policy attempts_read on public.link_attempts for select to authenticated using (public.app_role() = 'admin');
drop policy if exists notes_read on public.notifications;
create policy notes_read on public.notifications for select to authenticated using (user_id = auth.uid());
-- No write policies: these tables change only through the functions below.
grant select, insert, update, delete on public.parent_children, public.link_codes, public.link_requests,
                                        public.link_attempts, public.notifications to authenticated;
revoke all on public.parent_children, public.link_codes, public.link_requests,
              public.link_attempts, public.notifications from anon;

-- ----- internal helpers -----
create or replace function public.require_parent() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(), '') <> 'parent' then
    raise exception 'Only a parent account can do this' using errcode = '42501';
  end if;
end $$;

create or replace function public.link_tries_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 5 - count(*)::int) from public.link_attempts
   where parent_id = auth.uid() and not ok and at > now() - interval '24 hours'
$$;

-- What a parent is shown before confirming: name, class and batch only
create or replace function public.child_card(p_student uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'login_id', p.login_id, 'name', p.name, 'class', c.name, 'batch', b.name)
    from public.students s join public.profiles p on p.id = s.id
    join public.classes c on c.id = s.class_id
    left join public.batches b on b.id = s.batch_id
   where s.id = p_student
$$;

create or replace function public.link_finish(p_parent uuid, p_student uuid, p_method text) returns void
language plpgsql security definer set search_path = public as $$
declare v_child text; v_parent text;
begin
  insert into public.parent_children (parent_id, student_id, method) values (p_parent, p_student, p_method)
  on conflict do nothing;
  if not found then return; end if;
  select name into v_child  from public.profiles where id = p_student;
  select name into v_parent from public.profiles where id = p_parent;
  insert into public.notifications (user_id, body)
  select pc.parent_id, format('%s was added to another parent account (%s) on %s. If you do not know about this, contact the centre.',
                              v_child, v_parent, to_char(now(), 'DD Mon YYYY'))
    from public.parent_children pc where pc.student_id = p_student and pc.parent_id <> p_parent;
  insert into public.audit_log (action, details)
  values ('link_child', jsonb_build_object('parent', p_parent, 'student', p_student, 'method', p_method));
end $$;

-- ----- parent functions (each returns {ok, error?, tries_left?, child?, linked?}) -----
-- Wrong details are recorded and returned as ok=false (not raised), so the try is counted.
-- Way 1. p_confirm = false only checks and returns the child's card; true links.
create or replace function public.link_child_by_id(p_login text, p_dob date, p_confirm boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_phone text; v_sid uuid;
begin
  perform public.require_parent();
  if public.link_tries_left() = 0 then
    return jsonb_build_object('ok', false, 'tries_left', 0, 'error', 'Too many wrong tries. Linking is locked for 24 hours. Please contact the centre.');
  end if;
  select public.norm_phone(phone) into v_phone from public.profiles where id = auth.uid();
  select s.id into v_sid
    from public.students s join public.profiles p on p.id = s.id and p.active
   where p.login_id = upper(trim(coalesce(p_login, ''))) and s.dob = p_dob and v_phone is not null
     and v_phone = any (select public.norm_phone(x) from unnest(s.parent_phones) x);
  if v_sid is null then
    insert into public.link_attempts (parent_id, ok) values (auth.uid(), false);
    return jsonb_build_object('ok', false, 'tries_left', public.link_tries_left(),
      'error', 'These details do not match our records for your mobile number. Check them, or use a code from the centre.');
  end if;
  if exists (select 1 from public.parent_children where parent_id = auth.uid() and student_id = v_sid) then
    return jsonb_build_object('ok', false, 'error', 'This child is already on your account.');
  end if;
  if not coalesce(p_confirm, false) then
    return jsonb_build_object('ok', true, 'child', public.child_card(v_sid));
  end if;
  insert into public.link_attempts (parent_id, ok) values (auth.uid(), true);
  perform public.link_finish(auth.uid(), v_sid, 'id');
  return jsonb_build_object('ok', true, 'linked', true, 'child', public.child_card(v_sid));
end $$;

-- Way 2. One-time code from the centre.
create or replace function public.redeem_link_code(p_code text, p_confirm boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); v_sid uuid;
begin
  perform public.require_parent();
  if public.link_tries_left() = 0 then
    return jsonb_build_object('ok', false, 'tries_left', 0, 'error', 'Too many wrong tries. Linking is locked for 24 hours. Please contact the centre.');
  end if;
  select c.student_id into v_sid
    from public.link_codes c join public.profiles p on p.id = c.student_id and p.active
   where c.code = v_code and c.used_at is null and c.expires_at > now();
  if v_sid is null then
    insert into public.link_attempts (parent_id, ok) values (auth.uid(), false);
    return jsonb_build_object('ok', false, 'tries_left', public.link_tries_left(),
      'error', 'This code is wrong, already used or expired. Ask the centre for a new one.');
  end if;
  if exists (select 1 from public.parent_children where parent_id = auth.uid() and student_id = v_sid) then
    return jsonb_build_object('ok', false, 'error', 'This child is already on your account.');
  end if;
  if not coalesce(p_confirm, false) then
    return jsonb_build_object('ok', true, 'child', public.child_card(v_sid));
  end if;
  update public.link_codes set used_by = auth.uid(), used_at = now() where code = v_code;
  insert into public.link_attempts (parent_id, ok) values (auth.uid(), true);
  perform public.link_finish(auth.uid(), v_sid, 'code');
  return jsonb_build_object('ok', true, 'linked', true, 'child', public.child_card(v_sid));
end $$;

-- Way 3. Ask the centre. Returns the request id.
create or replace function public.request_child_link(p_login text, p_name text, p_class text, p_note text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  perform public.require_parent();
  if length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'Write the child''s full name'; end if;
  if (select count(*) from public.link_requests where parent_id = auth.uid() and status = 'pending') >= 3 then
    raise exception 'You already have 3 requests waiting. Please wait for the centre to reply.';
  end if;
  insert into public.link_requests (parent_id, student_login, child_name, class_text, note)
  values (auth.uid(), nullif(upper(trim(coalesce(p_login, ''))), ''), trim(p_name),
          nullif(trim(coalesce(p_class, '')), ''), left(nullif(trim(coalesce(p_note, '')), ''), 500))
  returning id into v_id;
  insert into public.audit_log (action, details) values ('request_link', jsonb_build_object('request', v_id));
  return v_id;
end $$;

create or replace function public.cancel_link_request(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_parent();
  update public.link_requests set status = 'cancelled', decided_at = now()
   where id = p_id and parent_id = auth.uid() and status = 'pending';
  if not found then raise exception 'No such waiting request'; end if;
end $$;

create or replace function public.unlink_child(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_parent();
  delete from public.parent_children where parent_id = auth.uid() and student_id = p_student;
  if not found then raise exception 'This child is not on your account'; end if;
  insert into public.audit_log (action, details) values ('unlink_child', jsonb_build_object('parent', auth.uid(), 'student', p_student));
end $$;

create or replace function public.notifications_read() returns void
language sql security definer set search_path = public as $$
  update public.notifications set read = true where user_id = auth.uid() and not read;
$$;

-- ----- admin functions -----
-- New one-time code for a student (6 characters, no look-alikes such as 0/O or 1/I), valid 7 days
create or replace function public.admin_create_link_code(p_student uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_hex text; v_code text; i int;
begin
  perform public.require_admin();
  if not exists (select 1 from public.students where id = p_student) then raise exception 'No such student'; end if;
  loop
    v_hex := replace(gen_random_uuid()::text, '-', ''); v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_abc, (('x' || substr(v_hex, i * 2 - 1, 2))::bit(8)::int % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.link_codes where code = v_code);
  end loop;
  insert into public.link_codes (code, student_id) values (v_code, p_student);
  insert into public.audit_log (action, details) values ('create_link_code', jsonb_build_object('student', p_student));
  return jsonb_build_object('code', v_code, 'expires_at', now() + interval '7 days');
end $$;

-- Approve (p_student = the matching student) or reject (with a reason the parent sees)
create or replace function public.admin_decide_link_request(p_id bigint, p_approve boolean, p_student uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.link_requests;
begin
  perform public.require_admin();
  select * into r from public.link_requests where id = p_id and status = 'pending' for update;
  if r.id is null then raise exception 'No such waiting request'; end if;
  if p_approve then
    if not exists (select 1 from public.students where id = p_student) then raise exception 'Choose the student to link'; end if;
    perform public.link_finish(r.parent_id, p_student, 'request');
    update public.link_requests set status = 'approved', student_id = p_student, decided_by = auth.uid(), decided_at = now() where id = p_id;
    insert into public.notifications (user_id, body)
    values (r.parent_id, format('%s is now on your account.', (select name from public.profiles where id = p_student)));
  else
    update public.link_requests set status = 'rejected', reason = nullif(trim(coalesce(p_reason, '')), ''),
           decided_by = auth.uid(), decided_at = now() where id = p_id;
    insert into public.notifications (user_id, body)
    values (r.parent_id, format('Your request to add %s was not approved. %s', r.child_name,
                                coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Please contact the centre.')));
  end if;
  insert into public.audit_log (action, details)
  values ('decide_link_request', jsonb_build_object('request', p_id, 'approve', p_approve, 'student', p_student));
end $$;

create or replace function public.admin_link_parent(p_parent uuid, p_student uuid, p_link boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.profiles where id = p_parent and role = 'parent') then raise exception 'No such parent'; end if;
  if not exists (select 1 from public.students where id = p_student) then raise exception 'No such student'; end if;
  if p_link then
    perform public.link_finish(p_parent, p_student, 'admin');
  else
    delete from public.parent_children where parent_id = p_parent and student_id = p_student;
    insert into public.audit_log (action, details) values ('admin_unlink', jsonb_build_object('parent', p_parent, 'student', p_student));
  end if;
end $$;

-- Date of birth and the parents' mobile numbers recorded at admission
create or replace function public.admin_set_student_contact(p_id uuid, p_dob date, p_phones text[]) returns void
language plpgsql security definer set search_path = public as $$
declare v_phones text[];
begin
  perform public.require_admin();
  if exists (select 1 from unnest(coalesce(p_phones, '{}')) x where trim(x) <> '' and public.norm_phone(x) is null) then
    raise exception 'Each mobile number needs 10 digits';
  end if;
  select coalesce(array_agg(distinct public.norm_phone(x)), '{}') into v_phones
    from unnest(coalesce(p_phones, '{}')) x where trim(x) <> '';
  update public.students set dob = p_dob, parent_phones = v_phones where id = p_id;
  if not found then raise exception 'No such student'; end if;
  insert into public.audit_log (action, details)
  values ('set_student_contact', jsonb_build_object('student', p_id, 'phones', cardinality(v_phones)));
end $$;

revoke execute on function public.require_parent(), public.link_tries_left(), public.child_card(uuid),
                           public.link_finish(uuid, uuid, text) from public;
revoke execute on function public.link_child_by_id(text, date, boolean), public.redeem_link_code(text, boolean),
                           public.request_child_link(text, text, text, text), public.cancel_link_request(bigint),
                           public.unlink_child(uuid), public.notifications_read(),
                           public.admin_create_link_code(uuid), public.admin_decide_link_request(bigint, boolean, uuid, text),
                           public.admin_link_parent(uuid, uuid, boolean), public.admin_set_student_contact(uuid, date, text[])
                      from public, anon;
grant  execute on function public.link_child_by_id(text, date, boolean), public.redeem_link_code(text, boolean),
                           public.request_child_link(text, text, text, text), public.cancel_link_request(bigint),
                           public.unlink_child(uuid), public.notifications_read(),
                           public.admin_create_link_code(uuid), public.admin_decide_link_request(bigint, boolean, uuid, text),
                           public.admin_link_parent(uuid, uuid, boolean), public.admin_set_student_contact(uuid, date, text[]),
                           public.is_my_child(uuid), public.is_me_or_child(uuid), public.student_sees_test(uuid, text)
                      to authenticated;
