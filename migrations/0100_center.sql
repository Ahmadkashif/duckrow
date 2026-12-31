-- One center in each workspace.
create table center (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  state text not null,
  tz text not null,
  open integer not null,
  close integer not null,
  lunch text not null,            -- {slots, from, to, over}: who works longer than "over" gets one in this window
  rests integer not null default 0,
  breaks_inside integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create table room (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  usual text not null default '[]', -- children expected: [{band, count, from, to, days}]
  nap text,
  own integer,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index room_workspace on room (workspace_id, created_at);
create table staff (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  home text,
  rooms text not null default '[]',
  lead integer not null default 1,
  reserve integer not null default 0,
  shifts text not null default '[]', -- [{from, to, days}]
  lunch integer,                     -- null: as the center does it
  phone text not null default '',
  email text not null default '',
  seen text,                         -- the last approval this person said they had seen, by link
  seen_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index staff_workspace on staff (workspace_id, created_at);
-- A day that somebody has changed or approved. Other days are worked out from the usual week.
create table day (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  date text not null,
  version integer not null default 1,
  state text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, date)
);
create table day_step (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  day_id text not null references day(id) on delete cascade,
  version integer not null,
  label text not null,
  by_name text not null,
  state text,                        -- the day before this step, for undo
  undone integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index day_step_day on day_step (day_id, version);
-- What was approved. Never changed afterwards.
create table approval (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  date text not null,
  number integer not null,
  by_name text not null,
  reason text not null default '',
  short_minutes integer not null,
  state text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, date, number)
);
