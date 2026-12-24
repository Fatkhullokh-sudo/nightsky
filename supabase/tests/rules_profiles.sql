\set ON_ERROR_STOP on
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
set role authenticated;
set test.uid = :'A';
update profiles set bio = 'Small cafe', city = 'Tashkent';
select expect((select bio = 'Small cafe' from profiles where id = :'A'), 'own profile edited');
select expect((select count(*) = 2 from profiles), 'sees self and the approved partner only');
select expect_error($$update profiles set approved = true$$);
select expect_error($$update profiles set role = 'partner'$$);
update profiles set bio = 'hacked' where id = :'P';
select expect((select bio = '' from profiles where id = :'P'), 'cannot edit someone else');
\echo PROFILE RULES PASSED
