-- ======================= Doubts & support: students' doubts, follow-ups for students needing support =======================
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste this file > Run.
-- Safe to run again. If you ever re-run the main academics_schema.sql, run this file again afterwards
-- (the main schema drops every policy before re-creating its own).
-- Needs the helper functions of the main schema (my_role, my_ref, my_students, my_pairs, my_admin_students, my_teacher_students, student_batch).

create table if not exists public.doubts     (id text primary key, student_id text not null references public.students(id) on delete cascade,
                                              batch text not null, subject text not null, status text not null default 'open', data jsonb not null);
create table if not exists public.risk_notes (student_id text primary key references public.students(id) on delete cascade, centre text, data jsonb not null);
create index if not exists doubts_student_idx on public.doubts(student_id);
create index if not exists doubts_batch_idx   on public.doubts(batch, subject);

do $$ declare t text; begin
  foreach t in array array['doubts','risk_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists see             on public.doubts;
drop policy if exists admin_write     on public.doubts;
drop policy if exists student_asks    on public.doubts;
drop policy if exists student_updates on public.doubts;
drop policy if exists student_deletes on public.doubts;
drop policy if exists teacher_answers on public.doubts;
drop policy if exists staff           on public.risk_notes;

-- doubts: the student (and their parents) see their own; the teacher of that batch + subject sees and answers; the centre's admins see all
create policy see on public.doubts for select using (student_id in (select public.my_students())
  or student_id in (select public.my_admin_students())
  or ((select public.my_role()) = 'teacher' and (batch, subject) in (select p.batch, p.subject from public.my_pairs() p)));
create policy admin_write on public.doubts for all using (student_id in (select public.my_admin_students()))
  with check (student_id in (select public.my_admin_students()));
create policy student_asks on public.doubts for insert with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref())
  and batch = public.student_batch(student_id) and status = 'open');
create policy student_updates on public.doubts for update using ((select public.my_role()) = 'student' and student_id = (select public.my_ref()))
  with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref()) and status in ('open','closed'));
create policy student_deletes on public.doubts for delete using ((select public.my_role()) = 'student' and student_id = (select public.my_ref()) and status = 'open');
create policy teacher_answers on public.doubts for update
  using      ((select public.my_role()) = 'teacher' and (batch, subject) in (select p.batch, p.subject from public.my_pairs() p))
  with check ((select public.my_role()) = 'teacher' and (batch, subject) in (select p.batch, p.subject from public.my_pairs() p));

-- a student cannot change the teacher's answer; nobody but an admin moves a doubt to another student, batch or subject
create or replace function public.doubts_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if new.student_id <> old.student_id or new.batch <> old.batch or new.subject <> old.subject then
    raise exception 'a doubt keeps its student, batch and subject';
  end if;
  if public.my_role() = 'student' then
    new.data := (new.data - array['ans','ansBy','ansAt','cls'])
      || jsonb_strip_nulls(jsonb_build_object('ans', old.data->'ans', 'ansBy', old.data->'ansBy', 'ansAt', old.data->'ansAt', 'cls', old.data->'cls'));
  end if;
  return new;
end $$;
drop trigger if exists doubts_guard on public.doubts;
create trigger doubts_guard before update on public.doubts for each row execute function public.doubts_guard();

-- follow-ups for students needing support: only staff (the student's teachers and their centre's admins); never students or parents
create policy staff on public.risk_notes for all
  using      (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())))
  with check (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())));
