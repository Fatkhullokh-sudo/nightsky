\set ON_ERROR_STOP on
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
set role authenticated;
set test.uid = :'P';
insert into ref_links (label, target) values ('Story', 'https://example.uz/sale');
select expect_error($$insert into ref_links (label, target) values ('x', 'javascript:alert(1)')$$);
select expect_error($$insert into ref_links (label, target) values ('x', 'https://bank.uz@evil.uz')$$);
select code from ref_links limit 1 \gset
set test.uid = :'A';
select expect((select count(*) = 0 from ref_links), 'others cannot see the link');
select expect_error($$insert into ref_links (label, target) values ('x', 'https://a.uz')$$);
select expect_error($$select * from ref_clicks$$);
select expect(ref_open(:'code', 'visitor-one-1') = 'https://example.uz/sale', 'link opens');
select ref_open(:'code', 'visitor-one-1');
select ref_open(:'code', 'visitor-two-2');
select expect(ref_open('nope', 'visitor-two-2') is null, 'unknown code');
set test.uid = :'P';
select expect((select clicks = 3 and people = 2 from ref_stats()), 'clicks and people are counted');
\echo REFERRAL RULES PASSED
