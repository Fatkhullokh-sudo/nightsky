\set ON_ERROR_STOP on
\set U '00000000-0000-0000-0000-00000000000a'
set role authenticated;
set test.uid = :'U';
insert into ad_stats (source, day, campaign, campaign_id, currency, spend) values
  ('Meta Ads', '2026-12-01', 'Sale', '1', 'USD', 10),
  ('Meta Ads', '2026-12-01', 'Sale', '2', 'UZS', 50000);
select expect((select count(*) = 2 from ad_stats where campaign = 'Sale' and day = '2026-12-01' and source = 'Meta Ads'), 'same name, different ID: two rows');
select expect_error($$insert into ad_stats (source, day, campaign, campaign_id) values ('Meta Ads', '2026-12-01', 'Renamed', '1')$$);
insert into ad_stats (source, day, campaign, campaign_id, currency, spend) values ('Meta Ads', '2026-12-01', 'Renamed', '1', 'USD', 12)
  on conflict (user_id, source, day, campaign_key) do update set campaign = excluded.campaign, spend = excluded.spend;
select expect((select campaign = 'Renamed' and spend = 12 from ad_stats where campaign_id = '1'), 'same ID replaces its own day');
select expect_error($$insert into ad_stats (source, day, currency) values ('Other', '2026-12-02', 'usd$')$$);
insert into ad_stats (source, day) values ('Other', '2026-12-03');
select expect((select currency = '' from ad_stats where day = '2026-12-03'), 'currency is unknown unless given');
\echo IMPORT IDENTITY RULES PASSED
