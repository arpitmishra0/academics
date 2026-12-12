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

-- ======================= Parent meetings: slot bookings =======================
-- the meeting itself is a calendar entry of type 'ptm' (admins write the calendar); a booking is one student's slot.
-- No double booking: one slot per meeting (slot = time#desk) and one booking per student per meeting.
create table if not exists public.ptm_bookings (id text primary key, ptm_id text not null, student_id text not null references public.students(id) on delete cascade,
                                                slot text not null, data jsonb not null default '{}');
create unique index if not exists ptm_bookings_slot_uq    on public.ptm_bookings(ptm_id, slot);
create unique index if not exists ptm_bookings_student_uq on public.ptm_bookings(ptm_id, student_id);
alter table public.ptm_bookings enable row level security;
alter table public.ptm_bookings force row level security;
revoke all on public.ptm_bookings from anon;
grant select, insert, update, delete on public.ptm_bookings to authenticated;

drop policy if exists see           on public.ptm_bookings;
drop policy if exists family_books  on public.ptm_bookings;
drop policy if exists family_moves  on public.ptm_bookings;
drop policy if exists family_cancel on public.ptm_bookings;
drop policy if exists staff         on public.ptm_bookings;

create policy see on public.ptm_bookings for select using (student_id in (select public.my_students())
  or student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())));
create policy family_books on public.ptm_bookings for insert with check ((select public.my_role()) in ('student','parent') and student_id in (select public.my_students())
  and exists (select 1 from public.calendar c where c.id = ptm_id and c.data->>'type' = 'ptm'));
create policy family_moves on public.ptm_bookings for update using ((select public.my_role()) in ('student','parent') and student_id in (select public.my_students()))
  with check ((select public.my_role()) in ('student','parent') and student_id in (select public.my_students()));
create policy family_cancel on public.ptm_bookings for delete using ((select public.my_role()) in ('student','parent') and student_id in (select public.my_students()));
create policy staff on public.ptm_bookings for all
  using      (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())))
  with check (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())));

-- parents and students book a slot but cannot write the meeting notes or action items, or move a booking to another meeting or student
create or replace function public.ptm_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() in ('student','parent') then
    if tg_op = 'UPDATE' and (new.ptm_id <> old.ptm_id or new.student_id <> old.student_id) then
      raise exception 'a booking keeps its meeting and student';
    end if;
    new.data := (new.data - array['notes','acts','met','metBy','metAt'])
      || case when tg_op = 'UPDATE' then jsonb_strip_nulls(jsonb_build_object('notes', old.data->'notes', 'acts', old.data->'acts',
           'met', old.data->'met', 'metBy', old.data->'metBy', 'metAt', old.data->'metAt')) else '{}'::jsonb end;
  end if;
  return new;
end $$;
drop trigger if exists ptm_guard on public.ptm_bookings;
create trigger ptm_guard before insert or update on public.ptm_bookings for each row execute function public.ptm_guard();

-- which slots of a meeting are taken (no names), so a parent sees the free times
create or replace function public.ptm_taken(p text) returns table(slot text)
language sql stable security definer set search_path = public as $$
  select b.slot from public.ptm_bookings b where b.ptm_id = p and (select public.my_role()) is not null $$;
revoke all on function public.ptm_taken(text) from public, anon;
grant execute on function public.ptm_taken(text) to authenticated;
