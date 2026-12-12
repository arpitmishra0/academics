-- ======================= Plan items: syllabus tracker, Olympiad entries, office records (enquiries, message log) =======================
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste this file > Run.
-- Safe to run again. Run it after academics_schema.sql, practice_tables.sql and support_tables.sql
-- (and again whenever the main schema is re-run: the main schema drops every policy before re-creating its own).

create table if not exists public.syllabus      (id text primary key, batch text not null, subject text not null, data jsonb not null);
create table if not exists public.olymp_entries (id text primary key, student_id text not null references public.students(id) on delete cascade, data jsonb not null);
create table if not exists public.office        (id text primary key, centre text, kind text not null, data jsonb not null);
create index if not exists syllabus_batch_idx      on public.syllabus(batch);
create index if not exists olymp_entries_stu_idx   on public.olymp_entries(student_id);
create index if not exists office_kind_idx         on public.office(kind, centre);

do $$ declare t text; begin
  foreach t in array array['syllabus','olymp_entries','office'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists see            on public.syllabus;
drop policy if exists admin_write    on public.syllabus;
drop policy if exists teacher_write  on public.syllabus;
drop policy if exists see            on public.olymp_entries;
drop policy if exists staff          on public.olymp_entries;
drop policy if exists student_asks   on public.olymp_entries;
drop policy if exists student_again  on public.olymp_entries;
drop policy if exists admin_only     on public.office;

-- syllabus: everyone of the batch reads (students and parents see their batch's progress); the subject's teacher and the centre's admins write
create policy see on public.syllabus for select using (batch in (select public.my_batches())
  or batch in (select public.my_teacher_batches()) or batch in (select public.my_admin_batches()));
create policy admin_write on public.syllabus for all using (batch in (select public.my_admin_batches())) with check (batch in (select public.my_admin_batches()));
create policy teacher_write on public.syllabus for all
  using      ((select public.my_role()) = 'teacher' and (batch, subject) in (select p.batch, p.subject from public.my_pairs() p))
  with check ((select public.my_role()) = 'teacher' and (batch, subject) in (select p.batch, p.subject from public.my_pairs() p));

-- Olympiad entries: the student and parents read their own; the student's teachers and centre's admins enrol, record attendance and results.
-- A student may only ask to join (status 'requested'), and only while not yet enrolled.
create policy see on public.olymp_entries for select using (student_id in (select public.my_students())
  or student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())));
create policy staff on public.olymp_entries for all
  using      (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())))
  with check (student_id in (select public.my_admin_students()) or ((select public.my_role()) = 'teacher' and student_id in (select public.my_teacher_students())));
create policy student_asks on public.olymp_entries for insert with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref())
  and data->>'st' = 'requested');
create policy student_again on public.olymp_entries for update
  using      ((select public.my_role()) = 'student' and student_id = (select public.my_ref()) and coalesce(data->>'st', 'requested') in ('requested', 'removed'))
  with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref()) and data->>'st' = 'requested');

-- office records (admission enquiries with parents' phone numbers, message log): the centre's admins only
create policy admin_only on public.office for all
  using      ((select public.is_admin_all()) or centre in (select public.my_admin_centres()))
  with check ((select public.is_admin_all()) or centre in (select public.my_admin_centres()));

-- change history: the new tables are written to audit_log too (read by the Super Admin under Settings > Change history)
do $$ declare t text; begin
  foreach t in array array['syllabus','olymp_entries','office','doubts','risk_notes','ptm_bookings','questions','mocks'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
      execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
    end if;
  end loop;
end $$;
