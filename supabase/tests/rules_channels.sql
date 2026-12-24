\set ON_ERROR_STOP on
\set A '00000000-0000-0000-0000-00000000000a'
\set P '00000000-0000-0000-0000-00000000000b'
set role authenticated;
set test.uid = :'P';
insert into social_channels (platform, link, followers) values ('Instagram', 'https://example.com/a', 100), ('Telegram', 'https://example.com/b', 50);
insert into listings (partner_id, name, channel, unit, price, platform) values (:'P', 'Route', 'Bus', 'month', 300, ''), (:'P', 'Me', 'Blogger', 'story', 20, 'Instagram');
select expect_error($$insert into social_channels (platform, link) values ('Instagram', 'javascript:alert(1)')$$);
set test.uid = :'A';
select expect((select count(*) = 2 from social_channels), 'advertiser sees approved blogger channels');
select expect_error($$insert into social_channels (platform, link) values ('TikTok', 'https://example.com')$$);
delete from social_channels;
select expect((select count(*) = 2 from social_channels), 'cannot delete another person''s channel');
\echo CHANNEL RULES PASSED
