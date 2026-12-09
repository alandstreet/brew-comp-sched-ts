-- Exports the original BrewCompSched Postgres database as a BrewCompSchedTs data file.
--
--   psql -At -h localhost -U postgres -d brewcompsched -f scripts/export-from-postgres.sql > brewcompsched.json
--
-- Then use "Open" in the app to load brewcompsched.json.
-- Beers without a competition are skipped (the new app always files a beer under a competition).

select json_build_object(
  'format', 'brewcompsched',
  'version', 1,

  'people', coalesce((
    select json_agg(json_build_object(
      'personId', p.person_id,
      'name', p.name,
      'isJudge', p.is_judge,
      'isBjcp', p.is_bjcp
    ) order by p.name)
    from person p
  ), '[]'::json),

  'competitions', coalesce((
    select json_agg(json_build_object(
      'competitionId', c.competition_id,
      'name', c.name,
      'competitionDate', to_char(c.competition_date, 'YYYY-MM-DD'),
      'location', c.location,
      'maxBeersPerTable', c.max_beers_per_table,
      'tableBeerSpread', c.table_beer_spread,
      'officialIds', coalesce((
        select json_agg(co.person_id)
        from competition_officials co
        where co.competition_id = c.competition_id
      ), '[]'::json)
    ) order by c.competition_date)
    from competition c
  ), '[]'::json),

  'beers', coalesce((
    select json_agg(json_build_object(
      'beerId', b.beer_id,
      'competitionId', b.competition_id,
      'name', b.name,
      'brewerId', b.brewer_id,
      'bjcpClass', b.bjcp_class,
      'number', b.number,
      'received', b.received,
      'score', b.score,
      'tableId', b.table_id
    ) order by b.number)
    from beer b
    where b.competition_id is not null
  ), '[]'::json),

  -- judging_table has no competition column; a table belongs to the competition of its beers.
  'tables', coalesce((
    select json_agg(json_build_object(
      'tableId', t.table_id,
      'competitionId', tc.competition_id,
      'name', t.name,
      'judgeIds', coalesce((
        select json_agg(tj.person_id)
        from table_judges tj
        where tj.table_id = t.table_id
      ), '[]'::json)
    ) order by t.name)
    from judging_table t
    join (
      select distinct on (table_id) table_id, competition_id
      from beer
      where table_id is not null and competition_id is not null
    ) tc on tc.table_id = t.table_id
  ), '[]'::json)
);
