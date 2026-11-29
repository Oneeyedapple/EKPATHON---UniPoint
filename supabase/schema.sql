-- UniPoint: σχήμα βάσης, κανόνες χρώματος, σύνοψη 15 λεπτών, δεδομένα επίδειξης.
-- Τρέχει ολόκληρο στο Supabase → SQL Editor → New query → Run.
-- Μπορεί να ξανατρέξει: σβήνει και ξαναφτιάχνει τα αντικείμενα του UniPoint.

create extension if not exists pgcrypto with schema extensions;

drop view if exists public.institution_index;
drop table if exists public.demo_inbox, public.action_tokens, public.notification_outbox,
  public.incident_events, public.reports, public.qr_reports, public.abuse_events,
  public.incidents, public.places, public.buildings, public.institutions cascade;

-- ---------------------------------------------------------------------------
-- Πίνακες
-- ---------------------------------------------------------------------------

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text not null,
  participating boolean not null default true,
  withdrawn_at timestamptz,
  recipients_label text not null default 'ΤΥΠΑ και Μονάδα Προσβασιμότητας'
);

create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  slug text not null,
  name text not null,
  address text,
  lat double precision not null,
  lng double precision not null,
  porter_phone text,
  unique (institution_id, slug)
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings(id) on delete cascade,
  code text not null unique,
  name text not null,
  location_hint text,
  floor text not null,
  floor_order int not null default 0,
  kind text not null check (kind in ('elevator','stairlift','ramp','toilet','room','escalator','other')),
  lat double precision,
  lng double precision,
  qr_status text not null default 'ok' check (qr_status in ('ok','reported','printed')),
  -- Δημόσια κατάσταση (το μόνο που βλέπει το κοινό). 0 πράσινο, 1 κίτρινο, 2 κόκκινο.
  level smallint not null default 0 check (level between 0 and 2),
  open_incident_id uuid,
  last_report_at timestamptz,
  notified_at timestamptz,
  works_votes smallint not null default 0,
  updated_at timestamptz not null default now()
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  category text not null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  close_reason text check (close_reason in ('institution','community')),
  internal_status text not null default 'new'
    check (internal_status in ('new','notified','in_progress','resolved')),
  notified_at timestamptz,
  first_action_at timestamptz,
  resolved_at timestamptz,
  round int not null default 1
);

alter table public.places
  add constraint places_open_incident_fk foreign key (open_incident_id)
  references public.incidents(id) on delete set null;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  incident_id uuid references public.incidents(id) on delete cascade,
  kind text not null check (kind in ('problem','still_broken','works')),
  category text,
  details text[] not null default '{}',
  body text check (body is null or char_length(body) <= 500),
  reporter_hash text not null,
  round int not null default 1,
  idempotency_key text unique,
  held boolean not null default false,
  created_at timestamptz not null default now()
);
create index reports_reporter_time on public.reports (reporter_hash, created_at desc);
create index reports_incident on public.reports (incident_id);

create table public.incident_events (
  id bigint generated always as identity primary key,
  incident_id uuid not null references public.incidents(id) on delete cascade,
  kind text not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.notification_outbox (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  incident_id uuid not null references public.incidents(id) on delete cascade,
  report_id uuid references public.reports(id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table public.action_tokens (
  token_hash text primary key,
  incident_id uuid not null references public.incidents(id) on delete cascade,
  action text not null check (action in ('in_progress')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);

create table public.demo_inbox (
  id bigint generated always as identity primary key,
  institution_id uuid references public.institutions(id) on delete cascade,
  to_label text not null,
  subject text not null,
  body jsonb not null,
  created_at timestamptz not null default now()
);

create table public.qr_reports (
  id bigint generated always as identity primary key,
  place_id uuid not null references public.places(id) on delete cascade,
  problem text not null check (problem in ('missing','damaged','unreadable','wrong')),
  reporter_hash text not null,
  status text not null default 'reported' check (status in ('reported','printed','replaced')),
  created_at timestamptz not null default now()
);

create table public.abuse_events (
  id bigint generated always as identity primary key,
  reporter_hash text,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Κανόνες χρώματος
-- Κίτρινο: μία αναφορά. Κόκκινο: αναφορές από 2+ συσκευές.
-- Πράσινο ξανά: «Αποκαταστάθηκε» από το προσωπικό ή 3 «Όχι, λειτουργεί»
-- από διαφορετικές συσκευές μετά την τελευταία αναφορά προβλήματος.
-- ---------------------------------------------------------------------------

create or replace function public.submit_report(
  p_code text, p_kind text, p_category text, p_details text[], p_body text,
  p_reporter text, p_idem text
) returns jsonb
language plpgsql
set search_path = public, extensions
as $$
declare
  v_place public.places;
  v_inst public.institutions;
  v_inc public.incidents;
  v_report_id uuid;
  v_recent int;
  v_day int;
  v_reporters int;
  v_votes int;
  v_level smallint;
begin
  if p_kind not in ('problem','still_broken','works') then
    return jsonb_build_object('ok', false, 'error', 'bad_kind');
  end if;

  select * into v_place from public.places where code = upper(p_code);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'unknown_place');
  end if;

  select i.* into v_inst from public.institutions i
    join public.buildings b on b.institution_id = i.id
    where b.id = v_place.building_id;
  if not v_inst.participating then
    return jsonb_build_object('ok', false, 'error', 'withdrawn');
  end if;

  -- Ίδιο πάτημα δύο φορές (idempotency key)
  if p_idem is not null and exists (select 1 from public.reports where idempotency_key = p_idem) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'level', v_place.level);
  end if;

  -- Όρια ρυθμού: πάνω από 3 νέες αναφορές σε 10 λεπτά ή 10 σε 24 ώρες → αναμονή ελέγχου
  if p_kind = 'problem' then
    select count(*) filter (where created_at > now() - interval '10 minutes'),
           count(*) filter (where created_at > now() - interval '24 hours')
      into v_recent, v_day
      from public.reports
      where reporter_hash = p_reporter and kind = 'problem';
    if v_recent >= 3 or v_day >= 10 then
      insert into public.reports (place_id, kind, category, details, body, reporter_hash, idempotency_key, held)
        values (v_place.id, p_kind, p_category, coalesce(p_details, '{}'), nullif(trim(p_body), ''), p_reporter, p_idem, true);
      insert into public.abuse_events (reporter_hash, reason) values (p_reporter, 'rate_limit');
      return jsonb_build_object('ok', true, 'held', true, 'level', v_place.level);
    end if;
  end if;

  if v_place.open_incident_id is not null then
    select * into v_inc from public.incidents where id = v_place.open_incident_id for update;
  end if;

  -- «Όχι, λειτουργεί»
  if p_kind = 'works' then
    if v_inc.id is null then
      return jsonb_build_object('ok', true, 'noop', true, 'level', 0);
    end if;
    if exists (select 1 from public.reports where incident_id = v_inc.id and kind = 'works'
               and round = v_inc.round and reporter_hash = p_reporter) then
      return jsonb_build_object('ok', true, 'duplicate', true, 'level', v_place.level,
                                'works_votes', v_place.works_votes);
    end if;
    insert into public.reports (place_id, incident_id, kind, reporter_hash, round, idempotency_key)
      values (v_place.id, v_inc.id, 'works', p_reporter, v_inc.round, p_idem);
    select count(distinct reporter_hash) into v_votes from public.reports
      where incident_id = v_inc.id and kind = 'works' and round = v_inc.round;

    if v_votes >= 3 then
      perform public.close_incident(v_inc.id, 'community');
      return jsonb_build_object('ok', true, 'closed', true, 'level', 0);
    end if;
    update public.places set works_votes = v_votes, updated_at = now() where id = v_place.id;
    return jsonb_build_object('ok', true, 'level', v_place.level, 'works_votes', v_votes);
  end if;

  -- Αναφορά προβλήματος ή «Ναι, υπάρχει πρόβλημα»
  if v_inc.id is null then
    insert into public.incidents (place_id, category)
      values (v_place.id, coalesce(p_category, v_place.kind))
      returning * into v_inc;
    insert into public.incident_events (incident_id, kind) values (v_inc.id, 'opened');
  elsif exists (select 1 from public.reports where incident_id = v_inc.id
                and kind in ('problem','still_broken') and reporter_hash = p_reporter
                and round = v_inc.round) then
    -- Η ίδια συσκευή δεν μετράει δύο φορές στον ίδιο γύρο
    return jsonb_build_object('ok', true, 'duplicate', true, 'level', v_place.level);
  else
    -- Νέα αναφορά προβλήματος: μηδενίζει τα «λειτουργεί» (νέος γύρος)
    update public.incidents set round = round + 1 where id = v_inc.id returning * into v_inc;
  end if;

  insert into public.reports (place_id, incident_id, kind, category, details, body, reporter_hash, round, idempotency_key)
    values (v_place.id, v_inc.id, p_kind, coalesce(p_category, v_inc.category), coalesce(p_details, '{}'),
            nullif(trim(p_body), ''), p_reporter, v_inc.round, p_idem)
    returning id into v_report_id;

  select count(distinct reporter_hash) into v_reporters from public.reports
    where incident_id = v_inc.id and kind in ('problem','still_broken') and not held;
  v_level := case when v_reporters >= 2 then 2 else 1 end;

  update public.places
    set level = v_level, open_incident_id = v_inc.id, last_report_at = now(),
        works_votes = 0, updated_at = now()
    where id = v_place.id;

  insert into public.notification_outbox (institution_id, place_id, incident_id, report_id)
    values (v_inst.id, v_place.id, v_inc.id, v_report_id);

  return jsonb_build_object('ok', true, 'level', v_level, 'incident_id', v_inc.id);
end;
$$;

create or replace function public.close_incident(p_incident uuid, p_reason text)
returns void
language plpgsql
set search_path = public
as $$
begin
  update public.incidents
    set closed_at = now(), close_reason = p_reason, internal_status = 'resolved',
        resolved_at = now(), first_action_at = coalesce(first_action_at,
          case when p_reason = 'institution' then now() end)
    where id = p_incident and closed_at is null;
  if not found then
    return;
  end if;
  insert into public.incident_events (incident_id, kind)
    values (p_incident, case when p_reason = 'institution' then 'resolved_by_institution' else 'resolved_by_community' end);
  update public.places
    set level = 0, open_incident_id = null, works_votes = 0, notified_at = null, updated_at = now()
    where open_incident_id = p_incident;
end;
$$;

create or replace function public.set_in_progress(p_incident uuid)
returns jsonb
language plpgsql
set search_path = public
as $$
declare v_ok boolean;
begin
  update public.incidents
    set internal_status = 'in_progress', first_action_at = coalesce(first_action_at, now())
    where id = p_incident and closed_at is null
    returning true into v_ok;
  if v_ok then
    insert into public.incident_events (incident_id, kind) values (p_incident, 'in_progress');
  end if;
  return jsonb_build_object('ok', coalesce(v_ok, false));
end;
$$;

create or replace function public.use_action_token(p_token_hash text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare v_tok public.action_tokens;
begin
  select * into v_tok from public.action_tokens where token_hash = p_token_hash for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if v_tok.used_at is not null then return jsonb_build_object('ok', false, 'error', 'used'); end if;
  if v_tok.expires_at < now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  update public.action_tokens set used_at = now() where token_hash = p_token_hash;
  return public.set_in_progress(v_tok.incident_id) || jsonb_build_object('incident_id', v_tok.incident_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Σύνοψη 15 λεπτών: ένα «email» ανά ίδρυμα στα Εισερχόμενα επίδειξης
-- ---------------------------------------------------------------------------

create or replace function public.run_digest()
returns int
language plpgsql
set search_path = public, extensions
as $$
declare
  v_inst record;
  v_place record;
  v_items jsonb;
  v_token text;
  v_reports int;
  v_first timestamptz;
  v_last timestamptz;
  v_count int := 0;
begin
  if not pg_try_advisory_xact_lock(424242) then
    return 0;
  end if;

  for v_inst in
    select distinct i.* from public.institutions i
      join public.notification_outbox o on o.institution_id = i.id and o.sent_at is null
  loop
    v_items := '[]'::jsonb;
    v_reports := 0;
    v_first := null;
    v_last := null;

    for v_place in
      select p.id as place_id, p.code, p.name, p.location_hint, p.floor, p.level, b.name as building,
             o.incident_id, inc.category,
             count(o.id) as n, min(o.created_at) as first_at, max(o.created_at) as last_at,
             coalesce(array_agg(r.body order by r.created_at) filter (where r.body is not null), '{}') as texts
        from public.notification_outbox o
        join public.places p on p.id = o.place_id
        join public.buildings b on b.id = p.building_id
        join public.incidents inc on inc.id = o.incident_id
        left join public.reports r on r.id = o.report_id
        where o.institution_id = v_inst.id and o.sent_at is null and inc.closed_at is null
        group by p.id, p.code, p.name, p.location_hint, p.floor, p.level, b.name, o.incident_id, inc.category
        order by min(o.created_at)
    loop
      v_token := encode(gen_random_bytes(24), 'hex');
      insert into public.action_tokens (token_hash, incident_id, action)
        values (encode(digest(v_token, 'sha256'), 'hex'), v_place.incident_id, 'in_progress');
      v_items := v_items || jsonb_build_object(
        'code', v_place.code, 'name', v_place.name, 'hint', v_place.location_hint, 'building', v_place.building,
        'floor', v_place.floor, 'category', v_place.category, 'level', v_place.level,
        'reports', v_place.n, 'first_at', v_place.first_at, 'last_at', v_place.last_at,
        'texts', to_jsonb(v_place.texts), 'incident_id', v_place.incident_id, 'token', v_token);
      v_reports := v_reports + v_place.n;
      v_first := least(coalesce(v_first, v_place.first_at), v_place.first_at);
      v_last := greatest(coalesce(v_last, v_place.last_at), v_place.last_at);

      update public.incidents set internal_status = 'notified', notified_at = coalesce(notified_at, now())
        where id = v_place.incident_id and internal_status = 'new';
      update public.places set notified_at = coalesce(notified_at, now()), updated_at = now()
        where id = v_place.place_id and open_incident_id = v_place.incident_id;
    end loop;

    if jsonb_array_length(v_items) = 0 then
      update public.notification_outbox set sent_at = now()
        where institution_id = v_inst.id and sent_at is null;
      continue;
    end if;

    insert into public.demo_inbox (institution_id, to_label, subject, body)
      values (v_inst.id, v_inst.recipients_label,
        format('UniPoint · %s · %s %s, %s %s · %s–%s',
          v_inst.short_name,
          jsonb_array_length(v_items), case when jsonb_array_length(v_items) = 1 then 'σημείο' else 'σημεία' end,
          v_reports, case when v_reports = 1 then 'αναφορά' else 'αναφορές' end,
          to_char(v_first at time zone 'Europe/Athens', 'HH24:MI'),
          to_char(v_last at time zone 'Europe/Athens', 'HH24:MI')),
        jsonb_build_object('institution', v_inst.name, 'items', v_items));

    update public.notification_outbox set sent_at = now()
      where institution_id = v_inst.id and sent_at is null;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Δείκτης Ανταπόκρισης (μόνο συνολικά νούμερα ανά ίδρυμα)
-- ---------------------------------------------------------------------------

create view public.institution_index as
select
  i.id, i.slug, i.name, i.short_name, i.participating, i.withdrawn_at,
  (select count(*) from public.places p join public.buildings b on b.id = p.building_id
     where b.institution_id = i.id) as places,
  count(inc.id) filter (where inc.closed_at is null) as open_problems,
  round((percentile_cont(0.5) within group (order by extract(epoch from inc.first_action_at - inc.opened_at) / 3600)
         filter (where inc.first_action_at is not null))::numeric, 1) as median_first_action_hours,
  round(100.0 * count(inc.id) filter (where inc.first_action_at is null and inc.close_reason is distinct from 'community')
        / nullif(count(inc.id), 0)) as pct_no_action,
  round((percentile_cont(0.5) within group (order by extract(epoch from inc.closed_at - inc.opened_at) / 3600)
         filter (where inc.closed_at is not null))::numeric, 1) as median_to_green_hours,
  round(100.0 * count(inc.id) filter (where inc.closed_at is not null and inc.closed_at - inc.opened_at <= interval '72 hours')
        / nullif(count(inc.id), 0)) as pct_within_72h,
  count(inc.id) filter (where exists (
    select 1 from public.incidents prev
      where prev.place_id = inc.place_id and prev.id <> inc.id
        and prev.close_reason = 'institution'
        and prev.closed_at < inc.opened_at
        and inc.opened_at - prev.closed_at <= interval '14 days')) as reappeared
from public.institutions i
left join public.buildings b on b.institution_id = i.id
left join public.places p on p.building_id = b.id
left join public.incidents inc on inc.place_id = p.id
group by i.id;

-- ---------------------------------------------------------------------------
-- Δεδομένα επίδειξης (καλείται και από το κουμπί «Επαναφορά»)
-- ---------------------------------------------------------------------------

create or replace function public.seed_demo()
returns void
language plpgsql
set search_path = public, extensions
as $$
declare
  ekpa uuid; aueb uuid; di uuid; med uuid; main uuid;
  v_inc uuid;
  v_place uuid;
  k int;
begin
  truncate public.demo_inbox, public.action_tokens, public.notification_outbox,
    public.incident_events, public.reports, public.qr_reports, public.abuse_events,
    public.incidents, public.places, public.buildings, public.institutions cascade;

  insert into public.institutions (slug, name, short_name)
    values ('ekpa', 'Εθνικό και Καποδιστριακό Πανεπιστήμιο Αθηνών', 'ΕΚΠΑ') returning id into ekpa;
  insert into public.institutions (slug, name, short_name)
    values ('aueb', 'Οικονομικό Πανεπιστήμιο Αθηνών', 'ΟΠΑ') returning id into aueb;

  insert into public.buildings (institution_id, slug, name, address, lat, lng)
    values (ekpa, 'di', 'Τμήμα Πληροφορικής και Τηλεπικοινωνιών', 'Πανεπιστημιούπολη Ιλισίων', 37.9681, 23.7666)
    returning id into di;
  insert into public.buildings (institution_id, slug, name, address, lat, lng)
    values (ekpa, 'med', 'Ιατρική Σχολή', 'Γουδί', 37.9835, 23.7776) returning id into med;
  insert into public.buildings (institution_id, slug, name, address, lat, lng)
    values (aueb, 'main', 'Κεντρικό κτίριο', 'Πατησίων 76', 37.9941, 23.7322) returning id into main;

  insert into public.places (building_id, code, name, floor, floor_order, kind, lat, lng, qr_status) values
    (di,   'EKPA-DI-ELV-A',  'Ανελκυστήρας κεντρικής εισόδου', 'Ισόγειο', 0, 'elevator',  37.96812, 23.76655, 'ok'),
    (di,   'EKPA-DI-ELV-B',  'Ανελκυστήρας πτέρυγας Β',        'Ισόγειο', 0, 'elevator',  37.96830, 23.76690, 'ok'),
    (di,   'EKPA-DI-RMP-1',  'Ράμπα εισόδου αμφιθεάτρου',      'Ισόγειο', 0, 'ramp',      37.96795, 23.76640, 'ok'),
    (di,   'EKPA-DI-WC-0',   'Τουαλέτα ΑμεΑ ισογείου',         'Ισόγειο', 0, 'toilet',    37.96805, 23.76675, 'ok'),
    (di,   'EKPA-DI-WC-1',   'Τουαλέτα ΑμεΑ 1ου ορόφου',       '1ος όροφος', 1, 'toilet', 37.96818, 23.76680, 'ok'),
    (di,   'EKPA-DI-RM-A1',  'Αίθουσα διδασκαλίας Α',          '1ος όροφος', 1, 'room',   37.96822, 23.76645, 'ok'),
    (di,   'EKPA-DI-LFT-1',  'Αναβατόριο σκάλας βιβλιοθήκης',  '1ος όροφος', 1, 'stairlift', 37.96800, 23.76700, 'reported'),
    (med,  'EKPA-MED-ELV-1', 'Ανελκυστήρας Ιατρικής',          'Ισόγειο', 0, 'elevator',  37.98352, 23.77762, 'ok'),
    (med,  'EKPA-MED-RMP-1', 'Ράμπα κεντρικής εισόδου',        'Ισόγειο', 0, 'ramp',      37.98340, 23.77745, 'ok'),
    (main, 'AUEB-MAIN-ELV-1','Ανελκυστήρας κεντρικού κτιρίου', 'Ισόγειο', 0, 'elevator',  37.99412, 23.73222, 'ok'),
    (main, 'AUEB-MAIN-ELV-2','Ανελκυστήρας πτέρυγας Δεριγνύ',  'Ισόγειο', 0, 'elevator',  37.99430, 23.73200, 'ok'),
    (main, 'AUEB-MAIN-RMP-1','Ράμπα εισόδου Πατησίων',         'Ισόγειο', 0, 'ramp',      37.99398, 23.73240, 'ok'),
    (main, 'AUEB-MAIN-WC-2', 'Τουαλέτα ΑμεΑ 2ου ορόφου',       '2ος όροφος', 2, 'toilet', 37.99420, 23.73230, 'ok'),
    (main, 'AUEB-MAIN-RM-A', 'Αμφιθέατρο',                     'Ισόγειο', 0, 'room',      37.99405, 23.73210, 'ok');

  -- Καταγεγραμμένα σημεία του Τμήματος για την παρουσίαση.
  insert into public.places (building_id, code, name, floor, floor_order, kind, lat, lng) values
    (di, 'EKPA-DI-STAIR-MAIN', 'Κεντρική σκάλα εισόδου', 'Στάθμη εισόδου', 0, 'other', 37.96840365610029, 23.766817368808407),
    (di, 'EKPA-DI-AMPH', 'Αμφιθέατρο', 'Προαύλιος χώρος', 0, 'room', 37.96840700758864, 23.766114892619935),
    (di, 'EKPA-DI-WC-YARD', 'Τουαλέτες προαυλίου', 'Προαύλιος χώρος', 0, 'toilet', 37.96857957370716, 23.76639156732554),
    (di, 'EKPA-DI-ENTRY-MAIN', 'Είσοδος κεντρικού κτιρίου', 'Στάθμη εισόδου', 0, 'other', 37.96851810846129, 23.7668220319682),
    (di, 'EKPA-DI-ENTRY-READING', 'Είσοδος αναγνωστηρίου', 'Στάθμη εισόδου', 0, 'other', 37.96842348378537, 23.766881711117826),
    (di, 'EKPA-DI-ROOM-A56', 'Αίθουσα Α56', '1ος όροφος', 1, 'room', 37.96856227482732, 23.766908166451387),
    (di, 'EKPA-DI-ROOM-A03', 'Αίθουσα Α03', '1ος όροφος', 1, 'room', 37.96860667963437, 23.767169681837956),
    (di, 'EKPA-DI-ENTRY-SIDE', 'Πλαϊνή είσοδος', 'Στάθμη εισόδου', 0, 'other', 37.968483323478914, 23.76738662016901);

  -- Περιγραφές θέσης για τα αρχικά δεδομένα επίδειξης.
  update public.places p set location_hint = h.hint from (values
    ('EKPA-DI-ELV-A',  'Δίπλα στην κεντρική είσοδο, αριστερά'),
    ('EKPA-DI-ELV-B',  'Στο τέλος του διαδρόμου της πτέρυγας Β'),
    ('EKPA-DI-RMP-1',  'Στην πλαϊνή είσοδο του αμφιθεάτρου'),
    ('EKPA-DI-WC-0',   'Στον διάδρομο του ισογείου, δίπλα στις σκάλες'),
    ('EKPA-DI-WC-1',   'Στον διάδρομο του 1ου ορόφου, δίπλα στον ανελκυστήρα'),
    ('EKPA-DI-RM-A1',  'Πρώτη πόρτα δεξιά στον 1ο όροφο'),
    ('EKPA-DI-LFT-1',  'Στη σκάλα που οδηγεί στη βιβλιοθήκη'),
    ('EKPA-MED-ELV-1', 'Στο κεντρικό κλιμακοστάσιο'),
    ('EKPA-MED-RMP-1', 'Στην κεντρική είσοδο'),
    ('AUEB-MAIN-ELV-1','Στο κεντρικό φουαγιέ'),
    ('AUEB-MAIN-ELV-2','Στην είσοδο από την οδό Δεριγνύ'),
    ('AUEB-MAIN-RMP-1','Στην είσοδο από την οδό Πατησίων'),
    ('AUEB-MAIN-WC-2', 'Στον διάδρομο του 2ου ορόφου'),
    ('AUEB-MAIN-RM-A', 'Στο ισόγειο, μετά το φουαγιέ')
  ) as h(code, hint) where p.code = h.code;

  insert into public.qr_reports (place_id, problem, reporter_hash)
    select id, 'unreadable', 'demo-qr' from public.places where code = 'EKPA-DI-LFT-1';

  -- Ιστορικό για τον Δείκτη (κλειστά συμβάντα των προηγούμενων εβδομάδων)
  for k in 1..6 loop
    select id into v_place from public.places where code = (array['EKPA-DI-ELV-A','EKPA-DI-WC-1','EKPA-MED-ELV-1','EKPA-DI-RMP-1','EKPA-DI-ELV-B','EKPA-MED-RMP-1'])[k];
    insert into public.incidents (place_id, category, opened_at, notified_at, first_action_at, closed_at, resolved_at, close_reason, internal_status)
      values (v_place, 'other', now() - (k * 4 || ' days')::interval,
              now() - (k * 4 || ' days')::interval + interval '15 minutes',
              now() - (k * 4 || ' days')::interval + ((k % 3 + 1) || ' hours')::interval,
              now() - (k * 4 || ' days')::interval + ((20 + k * 6) || ' hours')::interval,
              now() - (k * 4 || ' days')::interval + ((20 + k * 6) || ' hours')::interval,
              'institution', 'resolved');
  end loop;
  for k in 1..5 loop
    select id into v_place from public.places where code = (array['AUEB-MAIN-ELV-2','AUEB-MAIN-RMP-1','AUEB-MAIN-WC-2','AUEB-MAIN-ELV-1','AUEB-MAIN-RM-A'])[k];
    insert into public.incidents (place_id, category, opened_at, notified_at, first_action_at, closed_at, resolved_at, close_reason, internal_status)
      values (v_place, 'other', now() - (k * 5 || ' days')::interval,
              now() - (k * 5 || ' days')::interval + interval '15 minutes',
              case when k % 2 = 0 then now() - (k * 5 || ' days')::interval + interval '30 hours' end,
              now() - (k * 5 || ' days')::interval + ((70 + k * 20) || ' hours')::interval,
              now() - (k * 5 || ' days')::interval + ((70 + k * 20) || ' hours')::interval,
              case when k % 2 = 0 then 'institution' else 'community' end, 'resolved');
  end loop;

  -- Τρέχουσα εικόνα (όπως στον πίνακα «Δεδομένα επίδειξης» του εγγράφου)
  perform public.demo_open('EKPA-DI-ELV-B', 'elevator', 3, 'notified', interval '50 minutes');
  perform public.demo_open('EKPA-DI-RMP-1', 'ramp', 1, 'notified', interval '35 minutes',
                           'Φραγμένη από αντικείμενα.');
  perform public.demo_open('EKPA-DI-WC-0', 'toilet', 2, 'in_progress', interval '3 hours');
  perform public.demo_open('AUEB-MAIN-ELV-1', 'elevator', 5, 'notified', interval '26 hours');
  perform public.demo_open('AUEB-MAIN-RMP-1', 'ramp', 1, 'notified', interval '2 hours');
  v_inc := public.demo_open('EKPA-MED-RMP-1', 'ramp', 1, 'notified', interval '5 hours');

  -- Ιατρική ράμπα: κίτρινο με 2 από τα 3 «Όχι, λειτουργεί»
  insert into public.reports (place_id, incident_id, kind, reporter_hash, round, created_at)
    select place_id, v_inc, 'works', 'demo-works-' || g, 1, now() - interval '1 hour'
      from public.incidents, generate_series(1, 2) g where id = v_inc;
  update public.places set works_votes = 2 where open_incident_id = v_inc;

  -- Αίθουσα Α: αποκαταστάθηκε χθες
  select id into v_place from public.places where code = 'EKPA-DI-RM-A1';
  insert into public.incidents (place_id, category, opened_at, notified_at, first_action_at, closed_at, resolved_at, close_reason, internal_status)
    values (v_place, 'room', now() - interval '30 hours', now() - interval '29 hours',
            now() - interval '27 hours', now() - interval '20 hours', now() - interval '20 hours',
            'institution', 'resolved');
end;
$$;

-- Βοηθητική για το seed: ανοιχτό συμβάν με n αναφορές από διαφορετικές συσκευές
create or replace function public.demo_open(
  p_code text, p_category text, p_n int, p_status text, p_age interval, p_text text default null
) returns uuid
language plpgsql
set search_path = public
as $$
declare v_place uuid; v_inc uuid; g int;
begin
  select id into v_place from public.places where code = p_code;
  insert into public.incidents (place_id, category, opened_at, notified_at, first_action_at, internal_status, round)
    values (v_place, p_category, now() - p_age, now() - p_age + interval '15 minutes',
            case when p_status = 'in_progress' then now() - p_age + interval '1 hour' end,
            p_status, p_n)
    returning id into v_inc;
  for g in 1..p_n loop
    insert into public.reports (place_id, incident_id, kind, category, body, reporter_hash, round, created_at)
      values (v_place, v_inc, case when g = 1 then 'problem' else 'still_broken' end, p_category,
              case when g = 1 then p_text end, 'demo-' || p_code || '-' || g, g,
              now() - p_age + ((g - 1) * 7 || ' minutes')::interval);
  end loop;
  update public.places
    set level = case when p_n >= 2 then 2 else 1 end, open_incident_id = v_inc,
        last_report_at = now() - p_age + ((p_n - 1) * 7 || ' minutes')::interval,
        notified_at = now() - p_age + interval '15 minutes', works_votes = 0, updated_at = now()
    where id = v_place;
  return v_inc;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ασφάλεια: το κοινό διαβάζει μόνο ιδρύματα, κτίρια και σημεία.
-- Όλες οι αλλαγές περνούν από τον server της εφαρμογής (service role).
-- ---------------------------------------------------------------------------

alter table public.institutions enable row level security;
alter table public.buildings enable row level security;
alter table public.places enable row level security;
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.incident_events enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.action_tokens enable row level security;
alter table public.demo_inbox enable row level security;
alter table public.qr_reports enable row level security;
alter table public.abuse_events enable row level security;

create policy "public read institutions" on public.institutions for select using (true);
create policy "public read buildings" on public.buildings for select using (true);
create policy "public read places" on public.places for select using (true);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'grant select on public.institutions, public.buildings, public.places to anon, authenticated';
    execute 'revoke execute on all functions in schema public from public, anon, authenticated';
    execute 'grant execute on all functions in schema public to service_role';
    execute 'grant all on all tables in schema public to service_role';
    execute 'grant usage, select on all sequences in schema public to service_role';
  end if;
end $$;

-- Ζωντανή ενημέρωση του χάρτη (Supabase Realtime)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      execute 'alter publication supabase_realtime add table public.places';
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- Σύνοψη κάθε 15 λεπτά (pg_cron). Αν το pg_cron δεν είναι ενεργό, η σύνοψη
-- στέλνεται από το κουμπί «Αποστολή σύνοψης τώρα» στο /ops.
do $$
begin
  begin
    execute 'create extension if not exists pg_cron';
    if exists (select 1 from cron.job where jobname = 'unipoint-digest') then
      perform cron.unschedule('unipoint-digest');
    end if;
    perform cron.schedule('unipoint-digest', '*/15 * * * *', 'select public.run_digest()');
  exception when others then
    raise notice 'pg_cron δεν είναι διαθέσιμο: %', sqlerrm;
  end;
end $$;

select public.seed_demo();
