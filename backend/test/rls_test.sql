-- Security and marking tests for schema.sql. Any failed check stops with an error.
\set ON_ERROR_STOP on
\set T1 '11111111-0000-0000-0000-000000000001'
\set T2 '11111111-0000-0000-0000-000000000002'
\set AD '11111111-0000-0000-0000-000000000003'
\set S1 '22222222-0000-0000-0000-000000000001'
\set S2 '22222222-0000-0000-0000-000000000002'
\set S3 '22222222-0000-0000-0000-000000000003'

-- ---------- Setup (as superuser, like the admin script with the service key) ----------
insert into public.classes values ('XII-A-2026','XII-A · Science','2026-27');
insert into auth.users (id,email) values (:'T1','t1@x'),(:'T2','t2@x'),(:'AD','ad@x'),(:'S1','s1@x'),(:'S2','s2@x'),(:'S3','s3@x');
insert into public.profiles (id,login_id,name,role) values
 (:'T1','TCH001','R. Mehta','teacher'),(:'T2','TCH002','K. Shah','teacher'),(:'AD','ADM001','Office','admin'),
 (:'S1','STU26012','Riya Patel','student'),(:'S2','STU26003','Aarav Shah','student'),(:'S3','STU26101','Other Class','student');
insert into public.students (id,class_id,roll) values (:'S1','XII-B-2026',12),(:'S2','XII-B-2026',3),(:'S3','XII-A-2026',1);
insert into public.teacher_classes values (:'T1','XII-B-2026'),(:'T2','XII-A-2026');
insert into public.batches values ('XII26-A1','XII-A-2026','A1');
update public.students set batch_id = 'XII26-MA' where id = :'S1';
update public.students set batch_id = 'XII26-EB' where id = :'S2';
update public.students set batch_id = 'XII26-A1' where id = :'S3';
\echo setup ok

-- ---------- Teacher T1 (XII-B) ----------
select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
insert into public.tests (id,class_id,name,test_date) values ('t-test','XII-B-2026','RLS Test','2026-11-10');
do $$ begin
  begin insert into public.tests (id,class_id,name) values ('t-bad','XII-A-2026','Not my class');
        raise exception 'FAIL: T1 created a test for a class they do not teach';
  exception when insufficient_privilege then null; end;
  begin insert into public.questions (test_id,q_no,subject,question,options,answer) values ('t-test',1,'Physics','x','["a","b","c","d"]',0);
        raise exception 'FAIL: direct insert into questions was allowed';
  exception when insufficient_privilege then null; end;
end $$;
select public.save_key('t-test', '[
  {"s":"Physics","q":"Q1","o":["a","b","c","d"],"a":0,"sol":["s1"]},
  {"s":"Physics","q":"Q2","o":["a","b","c","d"],"a":1},
  {"s":"Chemistry","q":"Q3","o":["a","b","c","d"],"a":2}]');
-- rows: S1 all right, S2 one blank one wrong, an unmatched row, and S3 (other class -> must not link)
select public.save_results('t-test','{"c":4,"w":-1,"u":0}','sheet.csv', jsonb_build_array(
  jsonb_build_object('student_id',:'S1','label','STU26012','name','Riya','answers','[0,1,2]'::jsonb),
  jsonb_build_object('student_id',:'S2','label','STU26003','name','Aarav','answers','[0,null,3]'::jsonb),
  jsonb_build_object('student_id',null,'label','STU26999','name','No Account','answers','[1,1,2]'::jsonb),
  jsonb_build_object('student_id',:'S3','label','STU26101','name','Other','answers','[]'::jsonb)));
do $$ declare r record; begin
  assert (select count(*) from public.results where test_id='t-test') = 4, 'FAIL: teacher should see 4 result rows';
  select * into r from public.results where label='STU26012'; assert r.total=12 and r.rank=1 and r.correct=3, 'FAIL: S1 score '||r.total;
  select * into r from public.results where label='STU26003'; assert r.total=3 and r.rank=3 and r.skipped=1 and r.wrong=1, 'FAIL: S2 score '||r.total;
  select * into r from public.results where label='STU26999'; assert r.total=7 and r.rank=2 and r.student_id is null, 'FAIL: unmatched row';
  select * into r from public.results where label='STU26101'; assert r.student_id is null and r.total=0, 'FAIL: other-class student was linked';
  select * into r from public.test_stats where test_id='t-test';
  assert r.size=4 and r.max_total=12 and r.avg_total=5.5 and r.top_total=12, 'FAIL: stats '||row_to_json(r);
  assert r.max_by_subject = '{"Physics":8,"Chemistry":4}'::jsonb, 'FAIL: max_by_subject '||r.max_by_subject;
  assert (select count(*) from public.profiles) = 3, 'FAIL: T1 should see self + 2 students, saw '||(select count(*) from public.profiles);
  assert (select count(*) from public.students) = 2, 'FAIL: T1 should see 2 students';
end $$;
reset role;
\echo teacher T1 ok

-- ---------- Student S1 before publishing ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests where id='t-test') = 1, 'FAIL: student cannot see own class test';
  assert (select count(*) from public.results) = 0, 'FAIL: results visible before publish';
  assert (select count(*) from public.responses) = 0, 'FAIL: answers visible before publish';
  assert (select count(*) from public.test_stats) = 0, 'FAIL: stats visible before publish';
  assert (select count(*) from public.questions where test_id='t-test') = 0, 'FAIL: unpublished key visible';
  assert (select count(*) from public.questions where test_id='ut3-2026') = 4, 'FAIL: published seed key not visible';
  assert (select count(*) from public.timetable) = 48, 'FAIL: timetable rows '||(select count(*) from public.timetable);
  begin perform public.set_publish('t-test', true, true); raise exception 'FAIL: student could publish';
  exception when insufficient_privilege then null; end;
  update public.tests set results_published = true where id='t-test';   -- RLS: silently 0 rows
end $$;
reset role;
do $$ begin assert not (select results_published from public.tests where id='t-test'), 'FAIL: student changed a test'; end $$;
\echo student before publish ok

-- ---------- Publish, then students ----------
select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
select public.set_publish('t-test', true, true);
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.results) = 1, 'FAIL: S1 should see exactly 1 result row';
  assert (select total from public.results) = 12, 'FAIL: S1 sees wrong total';
  assert (select count(*) from public.responses) = 1, 'FAIL: S1 should see only own answers';
  assert (select count(*) from public.test_stats where test_id='t-test') = 1, 'FAIL: S1 cannot see class stats';
  assert (select count(*) from public.questions where test_id='t-test') = 3, 'FAIL: S1 cannot see published key';
  assert (select count(*) from public.profiles) = 1, 'FAIL: S1 sees other profiles';
  assert (select count(*) from public.students) = 1, 'FAIL: S1 sees other students';
  assert (select count(*) from public.teacher_classes) = 0, 'FAIL: S1 sees teacher assignments';
  assert (select count(*) from public.audit_log) = 0, 'FAIL: S1 sees audit log';
end $$;
select public.password_changed();
reset role;
do $$ begin assert not (select must_change_password from public.profiles where login_id='STU26012'), 'FAIL: password flag'; end $$;

select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests) = 0, 'FAIL: S3 sees another class''s tests';
  assert (select count(*) from public.results) = 0, 'FAIL: S3 sees results';
  assert (select count(*) from public.timetable) = 0, 'FAIL: S3 sees another class''s timetable';
end $$;
reset role;
\echo students after publish ok

-- ---------- Teacher of another class ----------
select set_config('request.jwt.claim.sub', :'T2', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.results where test_id='t-test') = 0, 'FAIL: T2 sees XII-B results';
  assert (select count(*) from public.profiles) = 2, 'FAIL: T2 should see self + S3';
  begin perform public.save_key('t-test','[]'); raise exception 'FAIL: T2 changed XII-B key';
  exception when insufficient_privilege then null; end;
  begin perform public.clear_results('t-test'); raise exception 'FAIL: T2 cleared XII-B results';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
\echo other teacher ok

-- ---------- Re-marking ----------
select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
select public.save_key('t-test', '[
  {"s":"Physics","q":"Q1","o":["a","b","c","d"],"a":0},
  {"s":"Physics","q":"Q2","o":["a","b","c","d"],"a":1},
  {"s":"Chemistry","q":"Q3","o":["a","b","c","d"],"a":3}]');
do $$ begin
  assert (select total from public.results where label='STU26012') = 7, 'FAIL: S1 after key change';
  assert (select total from public.results where label='STU26003') = 8, 'FAIL: S2 after key change';
end $$;
select public.set_scheme('t-test','{"c":1,"w":0,"u":0}');
do $$ begin
  assert (select total from public.results where label='STU26012') = 2, 'FAIL: S1 after scheme change';
  assert (select max_total from public.test_stats where test_id='t-test') = 3, 'FAIL: max after scheme change';
end $$;
select public.clear_results('t-test');
do $$ begin
  assert (select count(*) from public.results where test_id='t-test') = 0, 'FAIL: clear_results';
  assert not (select results_published from public.tests where id='t-test'), 'FAIL: clear should unpublish';
end $$;
reset role;
\echo re-marking ok

-- ---------- v2: written-test marks, admin functions, publish permission, deactivation ----------
select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
select public.save_marks('t-test', 60, jsonb_build_array(
  jsonb_build_object('student_id',:'S1','marks',jsonb_build_object('Physics',50,'Chemistry',40)),
  jsonb_build_object('student_id',:'S2','marks',jsonb_build_object('Physics',30)),
  jsonb_build_object('student_id',:'S3','marks',jsonb_build_object('Physics',60))));
do $$ declare r record; begin
  assert (select count(*) from public.results where test_id='t-test') = 2, 'FAIL: other-class student got manual marks';
  assert (select total from public.results where label='STU26012') = 90, 'FAIL: S1 manual total';
  assert (select rank from public.results where label='STU26003') = 2, 'FAIL: S2 manual rank';
  select * into r from public.test_stats where test_id='t-test';
  assert r.size=2 and r.max_total=120 and r.top_total=90, 'FAIL: manual stats '||row_to_json(r);
  assert r.max_by_subject = '{"Physics":60,"Chemistry":60}'::jsonb, 'FAIL: manual max_by_subject';
  begin perform public.save_marks('t-test', 60, '[{"student_id":"22222222-0000-0000-0000-000000000001","marks":{"Physics":75}}]');
        raise exception 'FAIL: marks above max accepted';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin perform public.admin_update_student('22222222-0000-0000-0000-000000000001','x',null,1,50);
        raise exception 'FAIL: teacher used an admin function';
  exception when insufficient_privilege then null; end;
  begin perform public.admin_set_staff('11111111-0000-0000-0000-000000000001','x','admin','{}');
        raise exception 'FAIL: teacher made themself admin';
  exception when insufficient_privilege then null; end;
end $$;
update public.app_settings set value = 'false';   -- teacher: RLS lets this change 0 rows
reset role;
do $$ begin assert (select (value #>> '{}')::boolean from public.app_settings where key='teachers_can_publish'), 'FAIL: teacher changed settings'; end $$;

-- admin turns off teacher publishing
select set_config('request.jwt.claim.sub', :'AD', false); set role authenticated;
update public.app_settings set value = 'false' where key = 'teachers_can_publish';
select public.admin_update_student(:'S1', 'Riya Patel', null, 12, 91);
do $$ begin
  assert (select attendance from public.students where id='22222222-0000-0000-0000-000000000001') = 91, 'FAIL: admin attendance update';
  begin perform public.admin_update_student('22222222-0000-0000-0000-000000000001','x',null,1,150);
        raise exception 'FAIL: attendance 150 accepted';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin perform public.admin_set_staff('11111111-0000-0000-0000-000000000003','Office','teacher','{}');
        raise exception 'FAIL: admin removed own admin role';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
end $$;
select public.admin_set_staff(:'T2', 'K. Shah', 'teacher', array['XII-A-2026','XII-B-2026']);
reset role;

select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
do $$ begin
  begin perform public.set_publish('t-test', null, true); raise exception 'FAIL: teacher published while only admin may';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', :'AD', false); set role authenticated;
select public.set_publish('t-test', null, true);
update public.app_settings set value = 'true' where key = 'teachers_can_publish';
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
do $$ begin
  assert (select total from public.results where test_id='t-test') = 90, 'FAIL: S1 cannot see own manual result';
  assert (select count(*) from public.manual_marks) = 0, 'FAIL: student reads manual_marks';
  assert (select count(*) from public.app_settings) = 0, 'FAIL: student reads settings';
end $$;
reset role;
select set_config('request.jwt.claim.sub', :'T2', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.results where test_id='t-test') = 2, 'FAIL: T2 should now manage XII-B';
end $$;
reset role;

-- deactivate S2: their login still works for up to an hour, but they see nothing
update public.profiles set active = false where login_id = 'STU26003';
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests) = 0, 'FAIL: deactivated student sees tests';
  assert (select count(*) from public.results) = 0, 'FAIL: deactivated student sees results';
end $$;
reset role;
update public.profiles set active = true where login_id = 'STU26003';
\echo admin functions ok

-- ---------- v3: batches, batch-only exams, batch rank, promotion, batch timetable ----------
do $$ begin   -- t-test (whole class) was marked in v2: S1 in Morning A, S2 in Evening B
  assert (select batch_id||':'||batch_rank from public.results where label='STU26012') = 'XII26-MA:1', 'FAIL: S1 batch rank';
  assert (select batch_id||':'||batch_rank from public.results where label='STU26003') = 'XII26-EB:1', 'FAIL: S2 batch rank';
  assert (select batch_sizes from public.test_stats where test_id='t-test') = '{"XII26-EB":1,"XII26-MA":1}'::jsonb, 'FAIL: batch sizes';
end $$;
insert into public.timetable (class_id, batch_id, day, period, start_time, end_time, subject)
values ('XII-B-2026','XII26-EB','Monday',9,'16:00','16:45','Evening extra');

select set_config('request.jwt.claim.sub', :'T1', false); set role authenticated;
insert into public.tests (id,class_id,name,kind,batch_ids) values ('t-eb','XII-B-2026','Evening only','written',array['XII26-EB']);
do $$ begin
  begin insert into public.tests (id,class_id,name,batch_ids) values ('t-wrong','XII-B-2026','Wrong batch',array['XII26-A1']);
        raise exception 'FAIL: exam accepted a batch from another class';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin insert into public.tests (id,class_id,name,kind) values ('t-kind','XII-B-2026','Bad kind','paper');
        raise exception 'FAIL: unknown exam kind accepted';
  exception when check_violation then null; end;
end $$;
select public.save_marks('t-eb', 50, jsonb_build_array(jsonb_build_object('student_id',:'S2','marks',jsonb_build_object('Physics',40))));
select public.set_publish('t-eb', null, true);
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests where id='t-eb') = 0, 'FAIL: Morning A student sees an Evening-only exam';
  assert (select count(*) from public.timetable) = 48, 'FAIL: S1 sees another batch''s timetable rows';
end $$;
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests where id='t-eb') = 1, 'FAIL: Evening B student cannot see their exam';
  assert (select count(*) from public.timetable) = 49, 'FAIL: S2 should see class + own batch timetable';
  assert (select count(*) from public.test_stats where test_id='t-eb') = 1, 'FAIL: S2 cannot see t-eb stats';
end $$;
reset role;

-- promote S2 Evening B -> Morning A: old exam stays visible (has a result), history recorded
select set_config('request.jwt.claim.sub', :'AD', false); set role authenticated;
select public.admin_update_student(:'S2', 'Aarav Shah', 'XII26-MA', 3, null);
do $$ begin
  begin perform public.admin_update_student('22222222-0000-0000-0000-000000000002','x','NOPE',3,null); raise exception 'FAIL: unknown batch accepted';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
end $$;
-- move S3 to another class's batch: class follows the batch
select public.admin_update_student(:'S3', 'Other Class', 'XII26-MA', 1, null);
reset role;
do $$ begin
  assert (select count(*) from public.batch_history where student_id='22222222-0000-0000-0000-000000000002' and from_batch='XII26-EB' and to_batch='XII26-MA') = 1, 'FAIL: promotion not recorded';
  assert (select class_id from public.students where id='22222222-0000-0000-0000-000000000003') = 'XII-B-2026', 'FAIL: class did not follow batch';
end $$;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.tests where id='t-eb') = 1, 'FAIL: promoted student lost their old exam';
  assert (select count(*) from public.timetable) = 48, 'FAIL: promoted student still sees the old batch timetable';
  assert (select count(*) from public.batch_history) = 1, 'FAIL: student cannot see own batch history';
end $$;
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.batch_history) = 0, 'FAIL: student sees another student''s history';
end $$;
reset role;
\echo batches ok

-- ---------- Admin and anonymous ----------
select set_config('request.jwt.claim.sub', :'AD', false); set role authenticated;
do $$ begin
  assert (select count(*) from public.profiles) = 6, 'FAIL: admin should see everyone';
  assert (select count(*) from public.audit_log) >= 5, 'FAIL: audit log not written';
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false); set role anon;
do $$ begin
  begin perform 1 from public.results limit 1; raise exception 'FAIL: anon can read results';
  exception when insufficient_privilege then null; end;
  begin perform public.save_key('t-test','[]'); raise exception 'FAIL: anon can call save_key';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
\echo admin and anon ok
\echo ALL TESTS PASSED
