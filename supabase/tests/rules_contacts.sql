\set ON_ERROR_STOP on
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
set role authenticated;
set test.uid = :'P';
insert into contacts (phone, telegram) values ('+998 90 000 00 00', 'owner_demo');
set test.uid = :'A';
insert into contacts (phone, telegram) values ('+998 91 111 11 11', 'buyer_demo');
select expect((select count(*) = 1 from contacts), 'contacts table shows only your own row');
select expect((select telegram = 'owner_demo' from contact_of(:'P')), 'advertiser sees approved owner');
set test.uid = :'P';
select expect((select telegram = 'buyer_demo' from contact_of(:'A')), 'owner sees advertiser who sent an order');
update contacts set show_phone = false, show_socials = false;
set test.uid = :'A';
select expect((select phone = '' and telegram = 'owner_demo' from contact_of(:'P')), 'hidden phone stays hidden');
select expect((select count(*) = 0 from social_channels), 'hidden channels stay hidden');
select expect_error($$insert into contacts (user_id, phone) values ('00000000-0000-0000-0000-00000000000b', '+998900000001')$$);
insert into ad_stats (source, day, clicks) values ('Google Ads', '2026-12-01', 5);
set test.uid = :'P';
select expect((select count(*) = 0 from ad_stats), 'statistics are private');
select expect((select bool_and(use_ai()) from generate_series(1, 20)), '20 questions allowed');
select expect(not use_ai(), 'the 21st is refused');
\echo CONTACT AND STATS RULES PASSED
