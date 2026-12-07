-- ATBSOWA website schema, derived from docs/workbook-data-model.md
-- All tables are service-role only: RLS is enabled with no policies, so anon/auth
-- clients cannot read or write directly. Server code uses the service role.

create extension if not exists pgcrypto;

create table if not exists seasons (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  starts_on date,
  ends_on date,
  is_active boolean not null default false,
  national_challenge_on date,
  boty_hcp_base integer not null default 250,
  boty_hcp_rate numeric not null default 0.9,
  created_at timestamptz not null default now()
);

create table if not exists centres (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  address_line text,
  suburb text,
  postcode text,
  phone text,
  sort_order integer not null default 0
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  member_no integer not null unique,
  status text not null default 'Active',
  member_type text not null default 'Full',
  category text check (category in ('OPEN','RESTRICTED','JUNIOR')),
  gender char(1) check (gender in ('M','F')),
  first_name text not null,
  surname text not null,
  preferred_name text,
  date_of_birth date,
  mobile text,
  email text,
  starting_average integer,
  auth_user_id uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tournaments (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  tournament_no integer not null,
  code text not null,
  name text not null,
  held_on date not null,
  centre_id uuid references centres(id) on delete set null,
  venue_note text,
  format text not null default 'singles',
  oil_pattern text,
  squads integer not null default 1,
  check_in_time time not null default '08:30',
  entry_fee_cents integer,
  fee_note text,
  status text not null default 'draft'
    check (status in ('draft','drawn','locked','scored','finalised','archived')),
  notes text,
  created_at timestamptz not null default now(),
  unique (season_id, tournament_no)
);

create table if not exists tournament_divisions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  division text not null,
  hcp_base integer not null,
  hcp_rate numeric not null default 0.9,
  sort_order integer not null default 0,
  unique (tournament_id, division)
);

create table if not exists tournament_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  member_no integer not null,
  participation text not null default 'Y' check (participation in ('Y','R')),
  squad text,
  division text,
  team_id text,
  singles_option boolean not null default false,
  re_entry_of integer,
  created_at timestamptz not null default now(),
  unique (tournament_id, member_no)
);

create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  member_no integer not null,
  division text,
  squad text,
  block integer not null default 1,
  game_no integer not null check (game_no between 1 and 14),
  pinfall integer,
  unique (tournament_id, member_no, game_no)
);

create table if not exists results (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  member_no integer not null,
  division text,
  games_bowled integer not null default 0,
  pinfall integer not null default 0,
  day_average integer,
  scratch_rank integer,
  handicap_per_game integer not null default 0,
  handicap_pinfall integer not null default 0,
  handicap_rank integer,
  unique (tournament_id, member_no)
);

create table if not exists event_summaries (
  id uuid primary key default gen_random_uuid(),
  member_no integer not null,
  tournament_id uuid not null references tournaments(id) on delete cascade,
  pinfall integer not null default 0,
  games integer not null default 0,
  unique (member_no, tournament_id)
);

create table if not exists national_averages (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  member_no integer not null,
  entering_average integer,
  rolloff_events integer not null default 0,
  events_bowled integer not null default 0,
  pinfall integer not null default 0,
  games integer not null default 0,
  national_average integer,
  unique (season_id, member_no)
);

create table if not exists boty_points (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  tournament_id uuid references tournaments(id) on delete cascade,
  member_no integer not null,
  division text,
  games integer not null default 0,
  entering_average integer,
  scratch integer not null default 0,
  handicap_total integer not null default 0,
  points numeric not null default 0,
  unique (season_id, member_no, tournament_id)
);

create table if not exists high_scores (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  member_no integer not null,
  division text,
  best_game_scratch integer,
  best_game_hcp integer,
  best_series_scratch integer,
  best_series_hcp integer,
  unique (season_id, member_no)
);

create table if not exists lane_exclusions (
  id uuid primary key default gen_random_uuid(),
  bowler_a_no integer not null,
  bowler_b_no integer not null,
  rule text not null default 'Same Pair Only',
  notes text,
  unique (bowler_a_no, bowler_b_no)
);

create table if not exists lane_draws (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  block integer not null default 1,
  squad text,
  generated_at timestamptz not null default now(),
  generated_by text,
  locked boolean not null default false,
  locked_at timestamptz,
  unique (tournament_id, block, squad)
);

create table if not exists lane_draw_entries (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references lane_draws(id) on delete cascade,
  member_no integer not null,
  lane_pair integer,
  lane integer,
  team_id text,
  position integer,
  unique (draw_id, member_no)
);

create table if not exists lane_draw_locks (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references lane_draws(id) on delete cascade,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists lane_stats (
  id uuid primary key default gen_random_uuid(),
  event_date date not null,
  centre text,
  member_no integer not null,
  member_name text,
  squad text,
  ld1_pair integer,
  ld2_pair integer,
  end_pair_count integer not null default 0,
  total_blocks integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists side_pots (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  division text,
  pot_type text not null default 'Scratch Side Pot',
  member_no integer not null,
  games integer not null default 0,
  scratch_total integer not null default 0,
  rank integer,
  amount_cents integer,
  unique (tournament_id, pot_type, division, member_no)
);

create table if not exists challenge_entries (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  member_no integer not null,
  entering_average integer,
  status text not null default 'Y' check (status in ('Y','P')),
  rolloff_division text check (rolloff_division in ('OM','OF','CM','CF','RM','RF')),
  pacer_days text,
  unique (season_id, member_no)
);

create table if not exists challenge_rolloff_results (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  division text not null,
  member_no integer not null,
  day integer not null check (day in (1,2)),
  game_no integer not null check (game_no between 1 and 7),
  pinfall integer,
  unique (season_id, division, member_no, day, game_no)
);

create table if not exists committee_members (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  name text not null,
  email text,
  is_committee boolean not null default false,
  sort_order integer not null default 0,
  season_label text
);

create table if not exists state_team_members (
  id uuid primary key default gen_random_uuid(),
  season_label text not null,
  team text not null,
  member_name text not null,
  is_captain boolean not null default false,
  is_draft boolean not null default false,
  masters_rep text,
  sort_order integer not null default 0
);

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'read_only'
    check (role in ('super_admin','tournament_director','treasurer','read_only')),
  can_edit_workbook boolean not null default false,
  granted_by text,
  granted_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_email text,
  action text not null,
  table_name text,
  record_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

create table if not exists import_runs (
  id uuid primary key default gen_random_uuid(),
  filename text,
  file_size integer,
  status text not null default 'preview'
    check (status in ('preview','committed','rolled_back','failed')),
  dry_run boolean not null default true,
  summary jsonb,
  detail jsonb,
  actor_email text,
  created_at timestamptz not null default now(),
  committed_at timestamptz
);

create index if not exists idx_members_surname on members (surname, first_name);
create index if not exists idx_entries_tournament on tournament_entries (tournament_id);
create index if not exists idx_scores_tournament on scores (tournament_id, member_no);
create index if not exists idx_audit_at on audit_log (at desc);

-- RLS on, no policies: only the service role can touch these tables.
do $$
declare t text;
begin
  foreach t in array array[
    'seasons','centres','members','tournaments','tournament_divisions','tournament_entries',
    'scores','results','event_summaries','national_averages','boty_points','high_scores',
    'lane_exclusions','lane_draws','lane_draw_entries','lane_draw_locks','lane_stats','side_pots',
    'challenge_entries','challenge_rolloff_results','committee_members','state_team_members',
    'admin_users','audit_log','import_runs'
  ]
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
