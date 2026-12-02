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
create table if not exists public.audit_log    (id bigserial primary key, at timestamptz not null default now(), user_id uuid,
                                                login text, tbl text not null, row_key text, action text not null, before jsonb, after jsonb);

create index if not exists students_batch_idx on public.students(batch);
create index if not exists marks_student_idx  on public.marks(student_id);
create index if not exists topics_batch_idx   on public.topics(batch);
create index if not exists leaves_teacher_idx on public.leaves(teacher_id);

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

-- may the signed-in person see this student at all?
create or replace function public.can_see_student(sid text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s where s.id = sid and (
           s.id in (select public.my_students())
        or public.is_admin_for(public.batch_centre(s.batch))
        or s.batch in (select public.my_teacher_batches()))) $$;

create or replace function public.exam_visible(bs text[]) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_sa()
      or exists (select 1 from unnest(bs) b where public.is_admin_for(public.batch_centre(b))
                                             or b in (select public.my_teacher_batches())
                                             or b in (select public.my_batches())) $$;

create or replace function public.exam_published(e text) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select published from public.exams where id = e), false) $$;

create or replace function public.parent_hw_allowed() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select (value->>'parentHw')::boolean from public.settings where key = 'rules'), true) $$;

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
                           'timetable','leaves','topics','exams','marks','answer_keys','responses','app_users'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
  end loop;
end $$;

-- ---------- row level security ----------
do $$ declare t text; begin
  foreach t in array array['app_users','settings','centres','teachers','teacher_off','batches','combos','students','parents','parent_wards',
                           'timetable','leaves','topics','exams','marks','answer_keys','responses','hw_plans','audit_log'] loop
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

create policy own_or_admin on public.app_users for select using (id = auth.uid() or public.is_admin());
create policy sa_reads on public.audit_log for select using (public.is_sa());

-- master data: every signed-in person reads; admins write (a Centre Admin only for their centre)
create policy read_all on public.settings for select using (public.my_role() is not null);
create policy admin_write on public.settings for all using (public.is_admin()) with check (public.is_admin() and (key <> 'travel' or public.travel_edit_ok()));
create policy read_all on public.centres for select using (public.my_role() is not null);
create policy sa_write on public.centres for all using (public.is_sa()) with check (public.is_sa());
create policy read_all on public.teachers for select using (public.my_role() is not null);
create policy admin_write on public.teachers for all using (public.is_admin()) with check (public.is_admin());
create policy read_all on public.batches for select using (public.my_role() is not null);
create policy admin_write on public.batches for all using (public.is_admin_for(centre)) with check (public.is_admin_for(centre));
create policy read_all on public.combos for select using (public.my_role() is not null);
create policy admin_write on public.combos for all using (public.is_admin_for(centre)) with check (public.is_admin_for(centre));
create policy read_all on public.timetable for select using (public.my_role() is not null);
create policy admin_write on public.timetable for all using (public.is_admin()) with check (public.is_admin());

-- unavailable times and leave reasons: admins and the teacher; never students or parents
create policy admin_or_self on public.teacher_off for select using (public.is_admin() or (public.my_role() = 'teacher' and teacher_id = public.my_ref()));
create policy admin_write on public.teacher_off for all using (public.is_admin()) with check (public.is_admin());

create policy admin_or_self on public.leaves for select using (public.is_admin() or (public.my_role() = 'teacher' and teacher_id = public.my_ref()));
create policy admin_write on public.leaves for all using (public.is_admin()) with check (public.is_admin());
create policy teacher_asks on public.leaves for insert with check (public.my_role() = 'teacher' and teacher_id = public.my_ref() and status = 'pending');
create policy teacher_cancels on public.leaves for update using (public.my_role() = 'teacher' and teacher_id = public.my_ref() and status = 'pending')
                                                   with check (teacher_id = public.my_ref() and status in ('pending','cancelled'));

-- people
create policy see on public.students for select using (public.can_see_student(id));
create policy admin_write on public.students for all using (public.is_admin_for(public.batch_centre(batch))) with check (public.is_admin_for(public.batch_centre(batch)));
create policy see on public.parents for select using (public.is_admin() or (public.my_role() = 'parent' and id = public.my_ref()));
create policy admin_write on public.parents for all using (public.is_admin()) with check (public.is_admin());
create policy see on public.parent_wards for select using (public.is_admin() or (public.my_role() = 'parent' and parent_id = public.my_ref()));
create policy admin_write on public.parent_wards for all using (public.is_admin()) with check (public.is_admin());

-- topics covered: admins and teachers read all; learners their batches; the assigned teacher (or an admin) writes
create policy see on public.topics for select using (public.is_admin() or public.my_role() = 'teacher' or batch in (select public.my_batches()));
create policy write_admin on public.topics for all using (public.is_admin()) with check (public.is_admin());
create policy write_teacher on public.topics for all using (public.teaches(batch, subject)) with check (public.teaches(batch, subject));

-- exams
create policy see on public.exams for select using (public.exam_visible(batches));
create policy admin_write on public.exams for all using (public.is_admin()) with check (public.is_admin());

-- marks: learners only after publish; teachers write only their batch + subject before publish
create policy see on public.marks for select using (
  public.is_admin() or (public.my_role() = 'teacher' and public.can_see_student(student_id))
  or (student_id in (select public.my_students()) and public.exam_published(exam_id)));
create policy admin_write on public.marks for all using (public.is_admin()) with check (public.is_admin());
create policy teacher_write on public.marks for all
  using      (not public.exam_published(exam_id) and public.teaches(public.student_batch(student_id), subject))
  with check (not public.exam_published(exam_id) and public.teaches(public.student_batch(student_id), subject));

-- answer keys and recorded answers
create policy see on public.answer_keys for select using (
  public.is_admin() or (public.my_role() = 'teacher' and public.exam_visible(public.exam_batches(exam_id)))
  or (public.exam_published(exam_id) and public.exam_visible(public.exam_batches(exam_id))));
create policy write on public.answer_keys for all
  using      (public.is_admin() or (public.my_role() = 'teacher' and public.exam_visible(public.exam_batches(exam_id))))
  with check (public.is_admin() or (public.my_role() = 'teacher' and public.exam_visible(public.exam_batches(exam_id))));
create policy see on public.responses for select using (
  public.is_admin() or (public.my_role() = 'teacher' and public.can_see_student(student_id))
  or (student_id in (select public.my_students()) and public.exam_published(exam_id)));
create policy admin_write on public.responses for all using (public.is_admin()) with check (public.is_admin());

-- the homework tracker is the student's own; a parent may read it if the institute allows; nobody else
create policy own on public.hw_plans for all using (public.my_role() = 'student' and student_id = public.my_ref())
                                    with check (public.my_role() = 'student' and student_id = public.my_ref());
create policy parent_reads on public.hw_plans for select using (public.my_role() = 'parent' and public.parent_hw_allowed()
                                                               and student_id in (select public.my_students()));

-- ---------- functions the app calls ----------
-- results statistics for a published exam, without other students' names or marks:
-- per subject the average and the highest, and every total (for the rank), only to people who may see the exam
create or replace function public.exam_stats(e text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ex public.exams; subs jsonb; res jsonb;
begin
  select * into ex from public.exams where id = e;
  if ex.id is null or not ex.published or not public.exam_visible(ex.batches) then return null; end if;
  subs := ex.data->'subjects';
  with m as (select mk.* from public.marks mk join public.students s on s.id = mk.student_id
             where mk.exam_id = e and s.batch = any(ex.batches) and coalesce(s.data->>'status','active') <> 'left'),
       per as (select student_id, count(*) filter (where value <> 'AB') as n_written, count(*) as n_rows,
                      sum(case when value = 'AB' then 0 else value::numeric end) as tot from m group by student_id),
       full_ as (select tot from per where n_rows = jsonb_array_length(subs) and n_written > 0)
  select jsonb_build_object(
    'sub', coalesce((select jsonb_object_agg(subject, jsonb_build_object('avg', a, 'top', t))
                     from (select subject, round(avg(value::numeric), 2) a, max(value::numeric) t
                           from m where value <> 'AB' group by subject) q), '{}'::jsonb),
    'totals', coalesce((select jsonb_agg(tot order by tot desc) from full_), '[]'::jsonb))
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
             'can_see_student','exam_visible','exam_published','parent_hw_allowed','exam_stats','password_changed','audit') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
