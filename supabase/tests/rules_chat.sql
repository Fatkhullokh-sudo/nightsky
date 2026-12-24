\set ON_ERROR_STOP on
-- Runs after rules.sql, using the same users: A advertiser, P approved partner, X another advertiser.
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
\set X '00000000-0000-0000-0000-00000000000c'
set role authenticated;

set test.uid = :'P';
select expect_error(format($$insert into messages (listing_id, advertiser_id, body) select id, %L, 'spam' from listings limit 1$$, '00000000-0000-0000-0000-00000000000c'));
set test.uid = :'A';
insert into messages (listing_id, advertiser_id, body) select id, :'A', 'Is Friday free?' from listings limit 1;
insert into ad_requests (title, budget) values ('Cafe opening', 50);
set test.uid = :'P';
insert into messages (listing_id, advertiser_id, body) select id, :'A', 'Yes' from listings limit 1;
select expect((select count(*) = 2 from messages), 'partner reads and replies');
select expect((select count(*) = 1 from ad_requests), 'approved partner sees open requests');
set test.uid = :'X';
select expect((select count(*) = 0 from messages), 'stranger cannot read chat');
select expect((select count(*) = 0 from ad_requests), 'other advertisers do not see requests');
select expect_error(format($$insert into messages (listing_id, advertiser_id, body) select id, %L, 'x' from listings limit 1$$, '00000000-0000-0000-0000-00000000000a'));
set test.uid = :'A';
select expect_error($$update ad_requests set budget = 1$$);
update ad_requests set status = 'closed';
set test.uid = :'P';
select expect((select count(*) = 0 from ad_requests), 'closed requests are hidden');
\echo CHAT AND REQUEST RULES PASSED
