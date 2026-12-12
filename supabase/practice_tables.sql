-- ======================= Practice tab: question bank, mock tests, students' practice records =======================
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste this file > Run.
-- Safe to run again. If you ever re-run the main academics_schema.sql, run this file again afterwards
-- (the main schema drops every policy before re-creating its own).
-- Needs the helper functions of the main schema (my_role, my_ref, is_admin, my_students, my_batches, ...).

create table if not exists public.questions (id text primary key, cls text not null, subject text not null, data jsonb not null);
create table if not exists public.mocks     (id text primary key, batches text[] not null default '{}', data jsonb not null);
create table if not exists public.learn     (student_id text primary key references public.students(id) on delete cascade,
                                             batch text not null, data jsonb not null);
create index if not exists questions_cls_idx on public.questions(cls);
create index if not exists learn_batch_idx   on public.learn(batch);

do $$ declare t text; begin
  foreach t in array array['questions','mocks','learn'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists read_all      on public.questions;
drop policy if exists admin_write   on public.questions;
drop policy if exists teacher_add   on public.questions;
drop policy if exists teacher_own   on public.questions;
drop policy if exists teacher_del   on public.questions;
drop policy if exists see           on public.mocks;
drop policy if exists admin_write   on public.mocks;
drop policy if exists teacher_add   on public.mocks;
drop policy if exists teacher_own   on public.mocks;
drop policy if exists teacher_del   on public.mocks;
drop policy if exists see           on public.learn;
drop policy if exists own           on public.learn;

-- questions: everyone signed in reads (students practise from them); admins write any; a teacher writes their own
create policy read_all    on public.questions for select using ((select public.my_role()) is not null);
create policy admin_write on public.questions for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy teacher_add on public.questions for insert with check ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()));
create policy teacher_own on public.questions for update using ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()))
  with check ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()));
create policy teacher_del on public.questions for delete using ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()));

-- mock tests: seen by admins, and by teachers and learners of the batches they are for; written by admins or the teacher who made them
create policy see on public.mocks for select using ((select public.is_admin()) or data->>'byId' = (select public.my_ref())
  or exists (select 1 from unnest(batches) b where b in (select public.my_teacher_batches()) or b in (select public.my_batches())));
create policy admin_write on public.mocks for all using ((select public.is_admin())) with check ((select public.is_admin()));
create policy teacher_add on public.mocks for insert with check ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref())
  and batches <@ array(select public.my_teacher_batches()));
create policy teacher_own on public.mocks for update using ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()))
  with check ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()) and batches <@ array(select public.my_teacher_batches()));
create policy teacher_del on public.mocks for delete using ((select public.my_role()) = 'teacher' and data->>'byId' = (select public.my_ref()));

-- practice records: the student writes only their own row; the student, their parents, their teachers and their centre's admins read it.
-- Classmates never read each other's rows: the league table comes from batch_board() below (first name, avatar, weekly score only).
create policy see on public.learn for select using (student_id in (select public.my_students())
  or student_id in (select public.my_admin_students()) or student_id in (select public.my_teacher_students()));
create policy own on public.learn for all using ((select public.my_role()) = 'student' and student_id = (select public.my_ref()))
  with check ((select public.my_role()) = 'student' and student_id = (select public.my_ref()) and batch = public.student_batch(student_id));

-- the weekly league of the caller's batches: first name + initial, avatar, points, days practised, league score
create or replace function public.batch_board(w text)
returns table(sid text, batch text, nm text, av text, pts int, days int, score int)
language sql stable security definer set search_path = public as $$
  select l.student_id, l.batch,
         split_part(s.data->>'name', ' ', 1) || coalesce(' ' || nullif(left(split_part(s.data->>'name', ' ', 2), 1), ''), ''),
         coalesce(l.data->>'av', ''),
         coalesce((l.data->'wk'->>'pts')::int, 0),
         coalesce(jsonb_array_length(l.data->'wk'->'days'), 0),
         case when coalesce((l.data->'wk'->>'n')::int, 0) = 0 then 0 else
           round(60 * least(5, coalesce(jsonb_array_length(l.data->'wk'->'days'), 0)) / 5.0
               + 40 * (l.data->'wk'->>'c')::numeric / (l.data->'wk'->>'n')::numeric)::int end
  from public.learn l join public.students s on s.id = l.student_id
  where l.data->'wk'->>'w' = w and coalesce(s.data->>'status', 'active') <> 'left'
    and (l.batch in (select public.my_batches()) or l.batch in (select public.my_teacher_batches()) or l.batch in (select public.my_admin_batches())) $$;
revoke all on function public.batch_board(text) from public, anon;
grant execute on function public.batch_board(text) to authenticated;
