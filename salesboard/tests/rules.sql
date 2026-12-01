\set ON_ERROR_STOP on
\set QUIET on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','admin@x.test'),('00000000-0000-0000-0000-0000000000b1','a@x.test'),('00000000-0000-0000-0000-0000000000b2','b@x.test');
insert into members(id,full_name,email,role) select id, split_part(email,'@',1), email, case when email like 'admin%' then 'admin' else 'member' end from auth.users;
create function public.expect_fail(q text, label text) returns void language plpgsql as $$
declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when others then raise notice 'PASS %', label; return; end;
  if n = 0 then raise notice 'PASS %', label; else raise exception 'FAIL %', label; end if;
end $$;
create function public.expect(ok boolean, label text) returns void language plpgsql as $$
begin if ok then raise notice 'PASS %', label; else raise exception 'FAIL %', label; end if; end $$;
grant execute on function public.expect_fail(text,text), public.expect(boolean,text) to authenticated, anon;
insert into weekly_entries(member_id,week_start,outreach,booked,showed,closed,denied,revenue,reasons,status,revenue_approved)
 values ('00000000-0000-0000-0000-0000000000b2', current_week()-7, 90,7,4,1,2,30000,'{"Price":2}','submitted',true),
        ('00000000-0000-0000-0000-0000000000b2', current_week()-28, 1,1,1,0,0,0,'{}','draft',false);

set role authenticated;
set test.uid = '00000000-0000-0000-0000-0000000000b1';
insert into weekly_entries(member_id,week_start,outreach,booked,showed,closed,denied,revenue,reasons,status,revenue_approved)
 values (auth.uid(), current_week(), 200,20,14,5,3,200000,'{"Price":2,"Timing":1}','submitted',true);
select expect((select not revenue_approved from weekly_entries where member_id=auth.uid()), 'member cannot self-approve on insert');
update weekly_entries set revenue_approved=true where member_id=auth.uid();
select expect((select not revenue_approved from weekly_entries where member_id=auth.uid()), 'member cannot self-approve on update');
select expect((select count(*)=1 from weekly_entries), 'member sees only own entries');
select expect((select count(*)=1 from members), 'member sees only own profile');
select expect_fail($q$insert into members(id,full_name,email) values (gen_random_uuid(),'x','x@x')$q$, 'member cannot add members');
select expect_fail($q$update members set role='admin' where id=auth.uid()$q$, 'member cannot become admin');
select expect_fail($q$update weekly_entries set outreach=1 where member_id<>auth.uid()$q$, 'member cannot edit others');
select expect_fail($q$insert into weekly_entries(member_id,week_start) values ('00000000-0000-0000-0000-0000000000b2', current_week())$q$, 'member cannot insert for others');
select expect_fail($q$insert into weekly_entries(member_id,week_start) values (auth.uid(), current_week()-21)$q$, 'locked week rejected');
select expect_fail($q$insert into weekly_entries(member_id,week_start) values (auth.uid(), current_week()+7)$q$, 'future week rejected');
select expect_fail($q$update weekly_entries set reasons='{"Price":1}' where member_id=auth.uid()$q$, 'reason total must match');
select expect_fail($q$update weekly_entries set reasons='{"Other":3}' where member_id=auth.uid()$q$, 'Other needs comment');
select expect_fail($q$update weekly_entries set reasons='{"Price":4,"Timing":-1}' where member_id=auth.uid()$q$, 'negative reason rejected');
select expect_fail($q$update weekly_entries set showed=99 where member_id=auth.uid()$q$, 'showed cannot exceed booked');
select expect_fail($q$insert into targets(member_id,week_start) values (auth.uid(), current_week())$q$, 'member cannot set targets');
select expect_fail($q$insert into notes(member_id,body) values (auth.uid(),'x')$q$, 'member cannot write notes');
select expect_fail($q$update settings set lock_hours=100$q$, 'member cannot change settings');
select expect_fail($q$insert into leads(member_id,name,stage) values (auth.uid(),'L','denied')$q$, 'denied lead needs reason');
select expect((select count(*)=2 from leaderboard(current_week()-7,current_week()-7)), 'leaderboard lists all sales members');
select expect((select tag is null from leaderboard(current_week()-7,current_week()-7) where full_name='b'), 'low tag of others hidden');
set test.uid = '00000000-0000-0000-0000-0000000000b2';
select expect((select tag='support' from leaderboard(current_week()-7,current_week()-7) where full_name='b'), 'own low tag visible');
select expect((select score=23 from leaderboard(current_week()-7,current_week()-7) where full_name='b'), 'score matches wireframe example (23)');

set test.uid = '00000000-0000-0000-0000-00000000000a';
select expect((select revenue=0 and revenue_pending=200000 and score=60 from leaderboard(current_week(),current_week()) where full_name='a'), 'unapproved revenue not scored');
update weekly_entries set revenue_approved=true where week_start=current_week();
select expect((select score=100 and tag='top' from leaderboard(current_week(),current_week()) where full_name='a'), 'approved revenue gives 100');
select expect((select t_outreach=400 and weeks=2 from leaderboard(current_week()-7,current_week()) where full_name='a'), 'multi-week targets add up');
update members set active=false where full_name='a';
set test.uid = '00000000-0000-0000-0000-0000000000b1';
select expect((select count(*)=0 from weekly_entries), 'deactivated member reads nothing');
select expect((select count(*)=0 from leaderboard(current_week(),current_week())), 'deactivated member sees no leaderboard');
reset role; set role anon;
select expect_fail($q$select * from members$q$, 'signed-out visitor blocked');
select expect_fail($q$select * from leaderboard(current_date,current_date)$q$, 'signed-out leaderboard blocked');
