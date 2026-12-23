\set ON_ERROR_STOP on
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
\set X '00000000-0000-0000-0000-00000000000c'
insert into auth.users values (:'A'), (:'P'), (:'X');
create function public.expect_error(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'should have failed: %', q;
end $$;
create function public.expect(ok boolean, what text) returns void language plpgsql as
$$ begin if ok is not true then raise exception 'failed: %', what; end if; end $$;
set role authenticated;

set test.uid = :'P';
select expect_error(format($$insert into profiles values (%L, 'partner', 'Owner', true)$$, auth.uid()));  -- cannot self-approve
insert into profiles values (:'P', 'partner', 'Owner');
select expect_error(format($$insert into listings (partner_id, name, channel, unit, price) values (%L, 'S', 'TV', 'Days', 1)$$, auth.uid()));
select expect_error($$update profiles set approved = true$$);
reset role;
update profiles set approved = true where id = :'P';  -- what you do in the dashboard
set role authenticated;
insert into listings (partner_id, name, channel, unit, price) values (:'P', 'Screen', 'Billboard', 'Days', 100);
set test.uid = :'X';
insert into profiles values (:'X', 'advertiser', 'Stranger');
set test.uid = :'A';
insert into profiles values (:'A', 'advertiser', 'Cafe');
insert into orders (listing_id, qty, cost, status) select id, 3, 1, 'paid' from listings;
select expect((select cost = 300 and status = 'draft' from orders), 'database sets price and status');
select expect_error($$update profiles set role = 'partner'$$);
select expect_error($$update orders set cost = 1$$);
select expect_error($$update orders set status = 'in_review'$$);  -- no Uzbek text
update orders set text_uz = 'Yangi qahva';

set test.uid = :'P';
select expect((select count(*) = 0 from orders), 'partner cannot see drafts');
set test.uid = :'A';
update orders set status = 'in_review';
select expect_error($$update orders set status = 'approved'$$);  -- advertiser cannot approve

set test.uid = :'X';
select expect((select count(*) = 0 from orders), 'stranger sees nothing');
update orders set status = 'cancelled';  -- touches no rows
select expect((select count(*) = 0 from order_events), 'stranger sees no history');

set test.uid = :'P';
select expect_error($$update orders set text_uz = 'changed'$$);
select expect_error($$update orders set status = 'changes_requested'$$);  -- no comment
update orders set status = 'changes_requested', note = 'Add opening hours';
set test.uid = :'A';
update orders set text_uz = 'Yangi qahva 8:00 dan', status = 'in_review';
set test.uid = :'P';
update orders set status = 'approved';
select expect_error($$update orders set status = 'live'$$);  -- not paid yet
set test.uid = :'A';
update orders set status = 'paid';
set test.uid = :'P';
update orders set status = 'live';
update orders set status = 'proof_sent', note = 'https://example.com/p', views = 5000, leads = 12;
set test.uid = :'A';
select expect_error($$update orders set leads = 999$$);
update orders set status = 'completed';
select expect((select status = 'completed' and leads = 12 from orders), 'order completed');
select expect((select count(*) = 8 from order_events), 'history recorded');
\echo ALL DATABASE RULES PASSED
