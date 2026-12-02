-- Security tests for supabase/academics_schema.sql. Run by run_academics_tests.ps1 on a throwaway local PostgreSQL.
-- Each block signs in as one person (request.jwt.claim.sub) and checks what they can and cannot see or change.
\set ON_ERROR_STOP 1

-- ---------- seed (as the database owner, like the admin tool with the secret key) ----------
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-0000000000a1','adm001@x'), ('00000000-0000-0000-0000-0000000000c1','ca001@x'),
 ('00000000-0000-0000-0000-0000000000f1','tch001@x'), ('00000000-0000-0000-0000-0000000000f2','tch002@x'),
 ('00000000-0000-0000-0000-0000000000b1','alk26-0001@x'), ('00000000-0000-0000-0000-0000000000b6','vas26-0006@x'),
 ('00000000-0000-0000-0000-0000000000d1','p9824000101@x');
insert into public.app_users(id, login, role, ref, centre, name) values
 ('00000000-0000-0000-0000-0000000000a1','ADM001','sa',null,null,'Super Admin'),
 ('00000000-0000-0000-0000-0000000000c1','CA001','ca',null,'ALK','Centre Admin Alkapuri'),
 ('00000000-0000-0000-0000-0000000000f1','TCH001','teacher','T1',null,'R. Rao'),
 ('00000000-0000-0000-0000-0000000000f2','TCH002','teacher','T2',null,'K. Mehta'),
 ('00000000-0000-0000-0000-0000000000b1','ALK26-0001','student','S1',null,'Aarav M.'),
 ('00000000-0000-0000-0000-0000000000b6','VAS26-0006','student','S6',null,'Meera T.'),
 ('00000000-0000-0000-0000-0000000000d1','9824000101','parent','G1',null,'Mrs. Mehta');
insert into public.settings values ('rules','{"parentHw":true,"travelEdit":"sa"}'), ('travel','{"ALK|VAS":{"n":30,"p":45}}');
insert into public.centres values ('ALK','{"name":"Alkapuri"}'), ('VAS','{"name":"Vasna"}');
insert into public.teachers values ('T1','{"name":"R. Rao","subjects":["Physics"]}'), ('T2','{"name":"K. Mehta","subjects":["Physics"]}');
insert into public.teacher_off values ('T1','["Wed-P5"]','{"Wed-P5":"Sick leave · leave L1"}'), ('T2','[]','{}');
insert into public.batches values
 ('XI-JA','ALK','{"name":"XI JEE A","needs":[["Physics",4,"T1"],["Chemistry",4,"T3"]]}'),
 ('XII-N','VAS','{"name":"XII NEET","needs":[["Physics",4,"T2"]]}');
insert into public.students values ('S1','XI-JA','{"name":"Aarav M.","dob":"2009-03-14"}'), ('S2','XI-JA','{"name":"Diya K."}'),
                                   ('S6','XII-N','{"name":"Meera T."}');
insert into public.parents values ('G1','{"name":"Mrs. Mehta","mobile":"9824000101"}');
insert into public.parent_wards values ('G1','S1');
insert into public.timetable values ('live','{"lessons":["XI-JA|Mon-P4|Physics"]}');
insert into public.leaves values ('L1','T1','approved','{"reason":"sick"}'), ('L2','T2','pending','{"reason":"planned"}');
insert into public.exams values ('E1','{XI-JA}',true,'{"subjects":[["Physics",40],["Chemistry",40]]}'),
                                ('E2','{XI-JA}',false,'{"subjects":[["Physics",40],["Chemistry",40]]}'),
                                ('E3','{XII-N}',true,'{"subjects":[["Physics",60]]}');
insert into public.marks values ('E1','S1','Physics','31'),('E1','S1','Chemistry','27'),('E1','S2','Physics','24'),('E1','S2','Chemistry','33'),
                                ('E2','S1','Physics','20'),('E3','S6','Physics','44');
insert into public.answer_keys values ('E1','[{"q":"…","a":"B"}]'), ('E2','[{"q":"…","a":"C"}]');
insert into public.responses values ('E1','S1','["B"]'), ('E1','S2','["A"]');
insert into public.hw_plans values ('S1','{"items":[{"id":"I1"}]}'), ('S6','{"items":[]}');

create function pg_temp.who(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;

-- ---------- not signed in: nothing ----------
set role anon;
do $$ begin
  begin perform count(*) from public.students; raise exception 'FAIL anon read students';
  exception when insufficient_privilege then null; end;
  begin perform public.exam_stats('E1'); raise exception 'FAIL anon called exam_stats';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ---------- student S1 ----------
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000b1');
do $$ begin
  assert (select count(*) from public.students) = 1, 'FAIL S1 should see only own student row';
  assert (select count(*) from public.marks) = 2, 'FAIL S1 should see own E1 marks only (2)';
  assert not exists (select 1 from public.marks where exam_id = 'E2'), 'FAIL S1 sees unpublished E2 marks';
  assert not exists (select 1 from public.marks where student_id = 'S2'), 'FAIL S1 sees S2 marks';
  assert (select count(*) from public.exams) = 2, 'FAIL S1 should see E1+E2 (own batch), not E3';
  assert (select count(*) from public.answer_keys) = 1, 'FAIL S1 should see only the published key';
  assert (select count(*) from public.responses) = 1, 'FAIL S1 should see only own answers';
  assert (select count(*) from public.leaves) = 0, 'FAIL S1 sees leave';
  assert (select count(*) from public.teacher_off) = 0, 'FAIL S1 sees teacher unavailable times';
  assert (select count(*) from public.parents) = 0, 'FAIL S1 sees parents';
  assert (select count(*) from public.audit_log) = 0, 'FAIL S1 reads audit log';
  assert (select count(*) from public.timetable) = 1, 'FAIL S1 cannot read timetable';
  assert (select count(*) from public.hw_plans) = 1, 'FAIL S1 should see only own tracker';
  assert (select jsonb_array_length(public.exam_stats('E1')->'totals')) = 2, 'FAIL exam_stats E1 should give 2 totals';
  assert (select (public.exam_stats('E1')->'sub'->'Physics'->>'top')::numeric) = 31, 'FAIL exam_stats top Physics';
  assert public.exam_stats('E2') is null, 'FAIL exam_stats on unpublished exam';
  assert public.exam_stats('E3') is null, 'FAIL exam_stats on another batch''s exam';
  update public.marks set value = '40' where student_id = 'S1';
  assert (select value from public.marks where exam_id='E1' and student_id='S1' and subject='Physics') = '31', 'FAIL S1 changed own mark';
  update public.hw_plans set data = '{"items":[{"id":"I1"},{"id":"I2"}]}' where student_id = 'S1';
  assert (select jsonb_array_length(data->'items') from public.hw_plans where student_id='S1') = 2, 'FAIL S1 cannot edit own tracker';
  begin insert into public.hw_plans values ('S2','{}'); raise exception 'FAIL S1 wrote S2 tracker';
  exception when insufficient_privilege then null; end;
  begin insert into public.students values ('S9','XI-JA','{}'); raise exception 'FAIL S1 added a student';
  exception when insufficient_privilege then null; end;
  begin insert into public.leaves values ('L9','T1','pending','{}'); raise exception 'FAIL S1 sent leave';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ---------- parent G1 (ward S1) ----------
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  assert (select count(*) from public.students) = 1 and (select id from public.students) = 'S1', 'FAIL G1 should see only ward S1';
  assert (select count(*) from public.parents) = 1, 'FAIL G1 should see own parent row';
  assert (select count(*) from public.marks) = 2, 'FAIL G1 should see ward''s published marks';
  assert (select count(*) from public.hw_plans) = 1, 'FAIL G1 should read ward tracker (allowed)';
  update public.hw_plans set data = '{}' where student_id = 'S1';
  assert (select jsonb_array_length(data->'items') from public.hw_plans where student_id='S1') = 2, 'FAIL G1 changed the tracker';
  assert (select count(*) from public.leaves) = 0, 'FAIL G1 sees leave';
end $$;
reset role;
update public.settings set value = '{"parentHw":false,"travelEdit":"sa"}' where key = 'rules';
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000d1');
do $$ begin assert (select count(*) from public.hw_plans) = 0, 'FAIL G1 reads tracker when the institute turned it off'; end $$;
reset role;
update public.settings set value = '{"parentHw":true,"travelEdit":"sa"}' where key = 'rules';

-- ---------- teacher T1 (XI-JA Physics) ----------
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  assert (select count(*) from public.students) = 2, 'FAIL T1 should see the 2 XI-JA students, not XII-N';
  assert (select count(*) from public.leaves) = 1, 'FAIL T1 should see only own leave';
  assert (select count(*) from public.teacher_off) = 1, 'FAIL T1 should see only own unavailable times';
  assert (select count(*) from public.exams) = 2, 'FAIL T1 should see the XI-JA exams';
  assert (select count(*) from public.marks) = 5, 'FAIL T1 should see the XI-JA marks (E1 + E2)';
  insert into public.marks values ('E2','S2','Physics','28');
  update public.marks set value = '22' where exam_id = 'E2' and student_id = 'S1' and subject = 'Physics';
  assert (select value from public.marks where exam_id='E2' and student_id='S1' and subject='Physics') = '22', 'FAIL T1 cannot update own subject mark';
  begin insert into public.marks values ('E2','S2','Chemistry','30'); raise exception 'FAIL T1 wrote Chemistry';
  exception when insufficient_privilege then null; end;
  begin insert into public.marks values ('E1','S2','Physics','30'); raise exception 'FAIL T1 changed a published exam';
  exception when insufficient_privilege or unique_violation then null; end;
  update public.marks set value = '39' where exam_id = 'E1' and student_id = 'S2' and subject = 'Physics';
  assert (select value from public.marks where exam_id='E1' and student_id='S2' and subject='Physics') = '24', 'FAIL T1 updated a published mark';
  insert into public.topics values ('XI-JA|Mon-P4|Physics','XI-JA','Physics','{"ch":"Kinematics","topic":"Projectile motion"}');
  begin insert into public.topics values ('XI-JA|Tue-P4|Chemistry','XI-JA','Chemistry','{}'); raise exception 'FAIL T1 wrote a Chemistry topic';
  exception when insufficient_privilege then null; end;
  insert into public.leaves values ('L3','T1','pending','{"reason":"planned"}');
  begin insert into public.leaves values ('L4','T2','pending','{}'); raise exception 'FAIL T1 sent leave for T2';
  exception when insufficient_privilege then null; end;
  begin update public.leaves set status = 'approved' where id = 'L3'; raise exception 'FAIL T1 approved own leave';
  exception when insufficient_privilege or check_violation then null; end;
  update public.leaves set status = 'cancelled' where id = 'L3';
  assert (select status from public.leaves where id = 'L3') = 'cancelled', 'FAIL T1 cannot cancel own pending leave';
  begin update public.batches set data = '{}' where id = 'XI-JA';
    if found then raise exception 'FAIL T1 changed a batch'; end if;
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.hw_plans) = 0, 'FAIL T1 reads a student tracker';
end $$;
reset role;

-- ---------- Centre Admin of Alkapuri ----------
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  assert (select count(*) from public.students) = 2, 'FAIL CA(ALK) should see only Alkapuri students';
  update public.batches set data = data || '{"strength":41}' where id = 'XI-JA';
  assert (select data->>'strength' from public.batches where id='XI-JA') = '41', 'FAIL CA cannot edit own centre batch';
  update public.batches set data = data || '{"strength":99}' where id = 'XII-N';
  assert (select data->>'strength' from public.batches where id='XII-N') is null, 'FAIL CA edited another centre';
  begin insert into public.students values ('S8','XII-N','{}'); raise exception 'FAIL CA added a student to another centre';
  exception when insufficient_privilege then null; end;
  begin update public.settings set value = '{}' where key = 'travel';
    if found then raise exception 'FAIL CA changed travel times'; end if;
  exception when insufficient_privilege then null; end;
  update public.leaves set status = 'approved' where id = 'L2';
  assert (select status from public.leaves where id='L2') = 'approved', 'FAIL CA cannot approve leave';
  assert (select count(*) from public.audit_log) = 0, 'FAIL CA reads the audit log';
  assert (select count(*) from public.hw_plans) = 0, 'FAIL CA reads a student tracker';
end $$;
reset role;

-- ---------- Super Admin ----------
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  assert (select count(*) from public.students) = 3, 'FAIL SA should see every student';
  assert (select count(*) from public.app_users) = 7, 'FAIL SA should list logins';
  assert (select count(*) from public.audit_log) > 0, 'FAIL SA cannot read the audit log';
  assert exists (select 1 from public.audit_log where tbl = 'marks' and login = 'TCH001'), 'FAIL teacher mark change not in audit log';
  update public.settings set value = '{"ALK|VAS":{"n":35,"p":50}}' where key = 'travel';
  assert (select value->'ALK|VAS'->>'n' from public.settings where key='travel') = '35', 'FAIL SA cannot change travel times';
  begin insert into public.app_users values (gen_random_uuid(),'X','sa',null,null,'X',true,true,now()); raise exception 'FAIL SA created a login from the app';
  exception when insufficient_privilege or foreign_key_violation then null; end;
end $$;
reset role;

-- ---------- a signed-in user with no app_users row (e.g. a stray sign-up) sees nothing ----------
insert into auth.users(id, email) values ('00000000-0000-0000-0000-0000000000ee','stray@x');
set role authenticated; select pg_temp.who('00000000-0000-0000-0000-0000000000ee');
do $$ begin
  assert (select count(*) from public.students) = 0 and (select count(*) from public.teachers) = 0
     and (select count(*) from public.timetable) = 0, 'FAIL a user without a login row sees data';
end $$;
reset role;

select 'ALL ACADEMICS TESTS PASSED' as result;
