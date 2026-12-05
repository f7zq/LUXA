-- 106: bus complete inside a room. Five categories on one English letter, three rounds, ten points for a right answer
-- nobody else wrote, five for one others wrote too, nothing for empty or wrong. The judge is a dictionary: the academy's
-- own app.dictionary for the four everyday categories plus a seeded list that also carries the countries. An objection is
-- a vote between the players: when most of the others accept it, that answer's points are taken back.
create table if not exists app.bus_words(
  category text not null check (category in ('human','animal','plant','object','country')),
  word text not null check (word ~ '^[a-z]{2,24}$'),
  primary key (category, word));
insert into app.bus_words(category,word) values
 ('country','argentina'),('country','australia'),('country','austria'),('country','algeria'),('country','angola'),
 ('country','belgium'),('country','brazil'),('country','bahrain'),('country','canada'),('country','chile'),('country','china'),
 ('country','colombia'),('country','croatia'),('country','denmark'),('country','egypt'),('country','ecuador'),('country','eritrea'),
 ('country','ethiopia'),('country','finland'),('country','france'),('country','germany'),('country','ghana'),('country','greece'),
 ('country','hungary'),('country','india'),('country','indonesia'),('country','iran'),('country','iraq'),('country','italy'),
 ('country','japan'),('country','jordan'),('country','kenya'),('country','kuwait'),('country','lebanon'),('country','libya'),
 ('country','malaysia'),('country','mexico'),('country','morocco'),('country','nepal'),('country','nigeria'),('country','norway'),
 ('country','oman'),('country','pakistan'),('country','peru'),('country','poland'),('country','portugal'),('country','qatar'),
 ('country','romania'),('country','russia'),('country','senegal'),('country','spain'),('country','sudan'),('country','sweden'),
 ('country','syria'),('country','tunisia'),('country','turkey'),('country','uganda'),('country','ukraine'),('country','yemen'),
 ('country','zambia'),('country','zimbabwe'),
 ('animal','ant'),('animal','ape'),('animal','bear'),('animal','bee'),('animal','bird'),('animal','camel'),('animal','cat'),
 ('animal','cheetah'),('animal','cow'),('animal','crocodile'),('animal','deer'),('animal','dog'),('animal','dolphin'),('animal','duck'),
 ('animal','eagle'),('animal','elephant'),('animal','falcon'),('animal','fish'),('animal','fox'),('animal','frog'),('animal','giraffe'),
 ('animal','goat'),('animal','horse'),('animal','hyena'),('animal','ibis'),('animal','jackal'),('animal','kangaroo'),('animal','lion'),
 ('animal','lizard'),('animal','monkey'),('animal','mouse'),('animal','ostrich'),('animal','owl'),('animal','panda'),('animal','parrot'),
 ('animal','penguin'),('animal','pig'),('animal','rabbit'),('animal','rat'),('animal','shark'),('animal','sheep'),('animal','snake'),
 ('animal','tiger'),('animal','turtle'),('animal','whale'),('animal','wolf'),('animal','zebra'),
 ('plant','apple'),('plant','apricot'),('plant','banana'),('plant','basil'),('plant','bean'),('plant','cactus'),('plant','carrot'),
 ('plant','cedar'),('plant','cherry'),('plant','corn'),('plant','cucumber'),('plant','daisy'),('plant','date'),('plant','fig'),
 ('plant','flower'),('plant','garlic'),('plant','grape'),('plant','grass'),('plant','jasmine'),('plant','lemon'),('plant','lily'),
 ('plant','mango'),('plant','mint'),('plant','oak'),('plant','olive'),('plant','onion'),('plant','orange'),('plant','palm'),
 ('plant','peach'),('plant','pear'),('plant','pepper'),('plant','pine'),('plant','potato'),('plant','rice'),('plant','rose'),
 ('plant','sage'),('plant','tomato'),('plant','tulip'),('plant','wheat'),
 ('object','airplane'),('object','anchor'),('object','apron'),('object','arrow'),('object','bag'),('object','ball'),('object','balloon'),
 ('object','basket'),('object','bed'),('object','bell'),('object','belt'),('object','bicycle'),('object','book'),('object','bottle'),
 ('object','box'),('object','brick'),('object','brush'),('object','bucket'),('object','button'),('object','camera'),('object','candle'),
 ('object','carpet'),('object','chair'),('object','clock'),('object','coat'),('object','comb'),('object','computer'),('object','cup'),
 ('object','curtain'),('object','desk'),('object','door'),('object','drum'),('object','envelope'),('object','eraser'),('object','fan'),
 ('object','fork'),('object','frame'),('object','glass'),('object','glove'),('object','hammer'),('object','hat'),('object','helmet'),
 ('object','jar'),('object','key'),('object','kettle'),('object','knife'),('object','ladder'),('object','lamp'),('object','laptop'),
 ('object','mirror'),('object','mug'),('object','needle'),('object','notebook'),('object','oven'),('object','pan'),('object','paper'),
 ('object','pen'),('object','pencil'),('object','phone'),('object','pillow'),('object','plate'),('object','pot'),('object','quilt'),
 ('object','radio'),('object','ring'),('object','rope'),('object','ruler'),('object','scissors'),('object','shelf'),('object','shirt'),
 ('object','shoe'),('object','sofa'),('object','spoon'),('object','table'),('object','towel'),('object','umbrella'),('object','vase'),
 ('object','watch'),('object','window'),('object','zipper'),
 ('human','adam'),('human','ahmed'),('human','ali'),('human','amal'),('human','anna'),('human','aya'),('human','baker'),('human','bilal'),
 ('human','carlos'),('human','chef'),('human','david'),('human','dina'),('human','doctor'),('human','driver'),('human','emma'),
 ('human','engineer'),('human','farmer'),('human','fatima'),('human','guard'),('human','hassan'),('human','huda'),('human','iman'),
 ('human','james'),('human','john'),('human','karim'),('human','khalid'),('human','laila'),('human','lawyer'),('human','layla'),
 ('human','mahmoud'),('human','mary'),('human','mona'),('human','nadia'),('human','nurse'),('human','omar'),('human','pilot'),
 ('human','rana'),('human','sara'),('human','teacher'),('human','tutor'),('human','waiter'),('human','writer'),('human','yara'),
 ('human','youssef'),('human','zainab')
on conflict do nothing;

create table if not exists app.bus_rounds(
  lobby_id bigint not null references app.game_lobbies(id) on delete cascade,
  round int not null check (round between 1 and 3),
  letter text not null check (letter ~ '^[A-Z]$'),
  ends_at timestamptz not null,
  closed boolean not null default false,
  primary key (lobby_id, round));
create table if not exists app.bus_answers(
  lobby_id bigint not null, round int not null, user_id uuid not null references auth.users(id) on delete cascade,
  human text, animal text, plant text, object text, country text,
  stopped boolean not null default false,
  at timestamptz not null default now(),
  primary key (lobby_id, round, user_id),
  foreign key (lobby_id, round) references app.bus_rounds(lobby_id, round) on delete cascade);
create table if not exists app.bus_points(
  lobby_id bigint not null, round int not null, user_id uuid not null, category text not null,
  word text, points int not null default 0, valid boolean not null default false, unique_ok boolean not null default false,
  primary key (lobby_id, round, user_id, category),
  foreign key (lobby_id, round) references app.bus_rounds(lobby_id, round) on delete cascade);
create table if not exists app.bus_objections(
  lobby_id bigint not null, round int not null, target uuid not null, category text not null, voter uuid not null,
  accept boolean not null, at timestamptz not null default now(),
  primary key (lobby_id, round, target, category, voter),
  foreign key (lobby_id, round) references app.bus_rounds(lobby_id, round) on delete cascade);
alter table app.bus_words enable row level security;
alter table app.bus_rounds enable row level security;
alter table app.bus_answers enable row level security;
alter table app.bus_points enable row level security;
alter table app.bus_objections enable row level security;

create or replace function app.bus_valid(p_category text, p_word text, p_letter text)
returns boolean language sql stable security definer set search_path='' as $$
  select case when p_word is null then false else
    lower(btrim(p_word)) ~ '^[a-z]{2,24}$'
    and upper(left(lower(btrim(p_word)),1)) = upper(p_letter)
    and (
      exists (select 1 from app.bus_words w where w.category = p_category and w.word = lower(btrim(p_word)))
      or (p_category <> 'country' and exists (select 1 from app.dictionary d where lower(d.word_en) = lower(btrim(p_word))))
    ) end;
$$;

create or replace function app.bus_in_room(p_lobby bigint, p_me uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.game_lobby_members m where m.lobby_id = p_lobby and m.user_id = p_me);
$$;

create or replace function app.bus_close(p_lobby bigint, p_round int) returns void language plpgsql security definer set search_path='' as $$
declare r app.bus_rounds; v_cat text; v_word text; v_ok boolean; v_shared boolean; v_pts int; a record;
begin
  select * into r from app.bus_rounds where lobby_id = p_lobby and round = p_round;
  if not found or r.closed then return; end if;
  update app.bus_rounds set closed = true where lobby_id = p_lobby and round = p_round;
  delete from app.bus_points where lobby_id = p_lobby and round = p_round;
  for a in select * from app.bus_answers where lobby_id = p_lobby and round = p_round loop
    foreach v_cat in array array['human','animal','plant','object','country'] loop
      v_word := case v_cat when 'human' then a.human when 'animal' then a.animal when 'plant' then a.plant
        when 'object' then a.object else a.country end;
      v_ok := app.bus_valid(v_cat, v_word, r.letter);
      v_shared := v_ok and exists (
        select 1 from app.bus_answers b where b.lobby_id = p_lobby and b.round = p_round and b.user_id <> a.user_id
          and lower(btrim(case v_cat when 'human' then b.human when 'animal' then b.animal when 'plant' then b.plant
            when 'object' then b.object else b.country end)) = lower(btrim(v_word)));
      v_pts := case when not v_ok then 0 when v_shared then 5 else 10 end;
      insert into app.bus_points(lobby_id, round, user_id, category, word, points, valid, unique_ok)
        values (p_lobby, p_round, a.user_id, v_cat, nullif(btrim(v_word),''), v_pts, v_ok, v_ok and not v_shared)
        on conflict (lobby_id, round, user_id, category) do update set word = excluded.word, points = excluded.points,
          valid = excluded.valid, unique_ok = excluded.unique_ok;
    end loop;
  end loop;
  update app.game_lobby_members m set score = least(1000, coalesce((
    select sum(p.points) from app.bus_points p where p.lobby_id = p_lobby and p.user_id = m.user_id), 0))
    where m.lobby_id = p_lobby;
end $$;

create or replace function api.bus_start(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; v_letter text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('bus',20);
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.host <> me then raise exception 'forbidden' using errcode='42501'; end if;
  if l.game_id <> 'bus_complete' then raise exception 'not a bus room' using errcode='22023'; end if;
  if exists (select 1 from app.bus_rounds where lobby_id = l.id) then raise exception 'already started' using errcode='54000'; end if;
  v_letter := substr('ABCDEFGHIJKLMNOPRSTW', 1 + floor(random() * 19)::int, 1);
  insert into app.bus_rounds(lobby_id, round, letter, ends_at) values (l.id, 1, v_letter, now() + interval '90 seconds');
  update app.game_lobbies set status = 'playing', ends_at = now() + interval '20 minutes' where id = l.id;
  return jsonb_build_object('round',1,'letter',v_letter,'ends_at',now() + interval '90 seconds');
end $$;

create or replace function api.bus_submit(p_code text, p_human text, p_animal text, p_plant text, p_object text, p_country text, p_stop boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; r app.bus_rounds;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('bus_submit',30);
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not app.bus_in_room(l.id, me) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.bus_rounds where lobby_id = l.id and not closed order by round desc limit 1;
  if not found then raise exception 'not playing' using errcode='54000'; end if;
  insert into app.bus_answers(lobby_id, round, user_id, human, animal, plant, object, country, stopped)
    values (l.id, r.round, me, left(btrim(coalesce(p_human,'')),24), left(btrim(coalesce(p_animal,'')),24),
      left(btrim(coalesce(p_plant,'')),24), left(btrim(coalesce(p_object,'')),24), left(btrim(coalesce(p_country,'')),24), coalesce(p_stop,false))
    on conflict (lobby_id, round, user_id) do update set human=excluded.human, animal=excluded.animal, plant=excluded.plant,
      object=excluded.object, country=excluded.country, stopped=excluded.stopped, at=now();
  if coalesce(p_stop,false) then perform app.bus_close(l.id, r.round); end if;
  return jsonb_build_object('round', r.round, 'closed', coalesce(p_stop,false));
end $$;

create or replace function api.bus_state(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; r app.bus_rounds; v_left int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not app.bus_in_room(l.id, me) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.bus_rounds where lobby_id = l.id order by round desc limit 1;
  if not found then return jsonb_build_object('started',false,'players',(select count(*) from app.game_lobby_members where lobby_id=l.id)); end if;
  if not r.closed and now() > r.ends_at then
    perform app.bus_close(l.id, r.round);
    select * into r from app.bus_rounds where lobby_id = l.id and round = r.round;
  end if;
  v_left := greatest(0, ceil(extract(epoch from (r.ends_at - now())))::int);
  return jsonb_build_object('started',true,'round',r.round,'letter',r.letter,'closed',r.closed,'left',v_left,
    'mine',(select jsonb_build_object('human',human,'animal',animal,'plant',plant,'object',object,'country',country,'stopped',stopped)
      from app.bus_answers where lobby_id=l.id and round=r.round and user_id=me),
    'submitted',(select count(*) from app.bus_answers where lobby_id=l.id and round=r.round),
    'players',(select count(*) from app.game_lobby_members where lobby_id=l.id),
    'scores',coalesce((select jsonb_agg(jsonb_build_object('name',app.display_of(m.user_id),'score',m.score,'mine',m.user_id=me) order by m.score desc)
      from app.game_lobby_members m where m.lobby_id=l.id),'[]'::jsonb),
    'round_points',coalesce((select jsonb_agg(jsonb_build_object('name',app.display_of(p.user_id),'category',p.category,'word',p.word,'points',p.points) order by p.user_id, p.category)
      from app.bus_points p where p.lobby_id=l.id and p.round=r.round),'[]'::jsonb));
end $$;

create or replace function api.bus_next(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; r app.bus_rounds; v_letter text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.host <> me then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.bus_rounds where lobby_id = l.id order by round desc limit 1;
  if not found then raise exception 'not started' using errcode='54000'; end if;
  if not r.closed then perform app.bus_close(l.id, r.round); end if;
  if r.round >= 3 then
    update app.game_lobbies set status = 'done' where id = l.id;
    return jsonb_build_object('done',true);
  end if;
  v_letter := substr('ABCDEFGHIJKLMNOPRSTW', 1 + floor(random() * 19)::int, 1);
  insert into app.bus_rounds(lobby_id, round, letter, ends_at) values (l.id, r.round + 1, v_letter, now() + interval '90 seconds');
  return jsonb_build_object('round', r.round + 1, 'letter', v_letter);
end $$;

create or replace function api.bus_object(p_code text, p_target uuid, p_category text, p_accept boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; r app.bus_rounds; v_others int; v_yes int; v_pts int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('bus_object',30);
  if p_category not in ('human','animal','plant','object','country') then raise exception 'bad category' using errcode='22023'; end if;
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not app.bus_in_room(l.id, me) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_target = me or not app.bus_in_room(l.id, p_target) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.bus_rounds where lobby_id = l.id order by round desc limit 1;
  if not found then raise exception 'not started' using errcode='54000'; end if;
  insert into app.bus_objections(lobby_id, round, target, category, voter, accept)
    values (l.id, r.round, p_target, p_category, me, coalesce(p_accept,true))
    on conflict (lobby_id, round, target, category, voter) do update set accept = excluded.accept, at = now();
  v_others := (select count(*) from app.game_lobby_members where lobby_id = l.id and user_id <> p_target);
  v_yes := (select count(*) from app.bus_objections where lobby_id = l.id and round = r.round and target = p_target and category = p_category and accept);
  if v_others > 0 and v_yes * 2 > v_others then
    select points into v_pts from app.bus_points where lobby_id=l.id and round=r.round and user_id=p_target and category=p_category;
    update app.bus_points set points = 0, valid = false, unique_ok = false
      where lobby_id=l.id and round=r.round and user_id=p_target and category=p_category;
    update app.game_lobby_members m set score = least(1000, coalesce((
      select sum(p.points) from app.bus_points p where p.lobby_id = l.id and p.user_id = m.user_id),0))
      where m.lobby_id = l.id;
    return jsonb_build_object('accepted',true,'taken_back',coalesce(v_pts,0));
  end if;
  return jsonb_build_object('accepted',false,'votes',v_yes,'of',v_others);
end $$;

revoke execute on function api.bus_start(text), api.bus_submit(text,text,text,text,text,text,boolean), api.bus_state(text),
  api.bus_next(text), api.bus_object(text,uuid,text,boolean) from public, anon;
grant execute on function api.bus_start(text), api.bus_submit(text,text,text,text,text,text,boolean), api.bus_state(text),
  api.bus_next(text), api.bus_object(text,uuid,text,boolean) to authenticated;
revoke execute on function app.bus_valid(text,text,text), app.bus_in_room(bigint,uuid), app.bus_close(bigint,int) from public, anon, authenticated;

insert into app.games(id,title,title_en,category,ord) values ('bus_complete','أتوبيس كومبليت','Bus complete','quiz',7)
on conflict(id) do update set title=excluded.title, title_en=excluded.title_en;

notify pgrst, 'reload schema';
