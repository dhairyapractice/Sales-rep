-- SalesBoard database. Run once in the Supabase SQL editor on a new project.
create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  email text not null unique,
  role text not null default 'member' check (role in ('admin','member')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- one settings row: when a week locks (hours after Monday 00:00 of the next week)
create table public.settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Kolkata',
  lock_hours int not null default 11 check (lock_hours between 0 and 167)
);
insert into public.settings (id) values (1);

-- a target applies from its week onwards until a newer one is set
create table public.targets (
  member_id uuid not null references public.members(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  outreach int not null default 200 check (outreach >= 0),
  booked int not null default 20 check (booked >= 0),
  showed int not null default 14 check (showed >= 0),
  closed int not null default 5 check (closed >= 0),
  revenue numeric(14,2) not null default 200000 check (revenue >= 0),
  primary key (member_id, week_start)
);

create table public.weekly_entries (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  outreach int not null default 0 check (outreach >= 0),
  booked int not null default 0 check (booked >= 0),
  showed int not null default 0 check (showed >= 0),
  pipeline int not null default 0 check (pipeline >= 0),
  closed int not null default 0 check (closed >= 0),
  denied int not null default 0 check (denied >= 0),
  revenue numeric(14,2) not null default 0 check (revenue >= 0),
  reasons jsonb not null default '{}'::jsonb,
  comment text not null default '',
  status text not null default 'draft' check (status in ('draft','submitted')),
  revenue_approved boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (member_id, week_start)
);

create table public.leads (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  value numeric(14,2) not null default 0 check (value >= 0),
  stage text not null default 'pipeline' check (stage in ('pipeline','closed','denied')),
  next_action text not null default '',
  next_date date,
  deny_reason text check (deny_reason in ('Price','Timing','No need','Chose competitor','No response','Other')),
  deny_note text not null default '',
  updated_at timestamptz not null default now(),
  constraint denied_needs_reason check (stage <> 'denied' or deny_reason is not null),
  constraint other_needs_note check (stage <> 'denied' or deny_reason <> 'Other' or length(trim(deny_note)) > 0)
);

create table public.notes (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

-- helpers (security definer so policies do not recurse)
create function public.is_active() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where id = auth.uid() and active) $$;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where id = auth.uid() and active and role = 'admin') $$;

create function public.current_week() returns date language sql stable security definer set search_path = '' as
$$ select date_trunc('week', now() at time zone s.timezone)::date from public.settings s $$;

create function public.week_open(w date) returns boolean language sql stable security definer set search_path = '' as
$$ select w <= date_trunc('week', now() at time zone s.timezone)::date
      and (now() at time zone s.timezone) < (w + 7)::timestamp + make_interval(hours => s.lock_hours)
   from public.settings s $$;

-- entry rules: reasons must add up on submit; members cannot approve revenue
create function public.check_entry() returns trigger language plpgsql set search_path = '' as $$
declare total int; bad int;
begin
  if jsonb_typeof(new.reasons) <> 'object' then raise exception 'Invalid denial reasons'; end if;
  select count(*) into bad from jsonb_each(new.reasons) r
   where r.key not in ('Price','Timing','No need','Chose competitor','No response','Other')
      or jsonb_typeof(r.value) <> 'number' or (r.value #>> '{}') !~ '^[0-9]{1,6}$';
  if bad > 0 then raise exception 'Invalid denial reasons'; end if;
  if new.status = 'submitted' then
    select coalesce(sum((r.value #>> '{}')::int), 0) into total from jsonb_each(new.reasons) r;
    if total <> new.denied then raise exception 'Denial reasons (%) must add up to denied meets (%)', total, new.denied; end if;
    if coalesce((new.reasons ->> 'Other')::int, 0) > 0 and length(trim(new.comment)) = 0 then
      raise exception 'Add a comment for "Other"';
    end if;
  end if;
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then new.revenue_approved := false;
    elsif new.revenue is distinct from old.revenue then new.revenue_approved := false;
    else new.revenue_approved := old.revenue_approved;
    end if;
  elsif tg_op = 'UPDATE' and new.revenue is distinct from old.revenue and new.revenue_approved = old.revenue_approved then
    new.revenue_approved := false;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger check_entry before insert or update on public.weekly_entries
  for each row execute function public.check_entry();

alter table public.members enable row level security;
alter table public.settings enable row level security;
alter table public.targets enable row level security;
alter table public.weekly_entries enable row level security;
alter table public.leads enable row level security;
alter table public.notes enable row level security;

create policy members_read on public.members for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy members_admin on public.members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy settings_read on public.settings for select to authenticated using (public.is_active());
create policy settings_admin on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy targets_read on public.targets for select to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid()));
create policy targets_admin on public.targets for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy entries_read on public.weekly_entries for select to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid()));
create policy entries_insert on public.weekly_entries for insert to authenticated
  with check (public.is_admin() or (public.is_active() and member_id = auth.uid() and public.week_open(week_start)));
create policy entries_update on public.weekly_entries for update to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid() and public.week_open(week_start)))
  with check (public.is_admin() or (public.is_active() and member_id = auth.uid() and public.week_open(week_start)));
create policy entries_delete on public.weekly_entries for delete to authenticated using (public.is_admin());

create policy leads_all on public.leads for all to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid()))
  with check (public.is_admin() or (public.is_active() and member_id = auth.uid()));

create policy notes_admin on public.notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Leaderboard: the only way members see other people's numbers.
-- Score = revenue 40, closed 25, showed 15, booked 10, outreach 10; each capped at target.
create function public.leaderboard(from_week date, to_week date)
returns table (
  member_id uuid, full_name text,
  outreach bigint, booked bigint, showed bigint, pipeline bigint, closed bigint, denied bigint,
  revenue numeric, revenue_pending numeric,
  t_outreach bigint, t_booked bigint, t_showed bigint, t_closed bigint, t_revenue numeric,
  submitted bigint, weeks bigint, score int, tag text
) language sql stable security definer set search_path = '' as $$
  with w as (
    select d::date as week_start
    from generate_series(
      date_trunc('week', greatest(from_week, public.current_week() - 728)::timestamp),
      least(to_week, public.current_week())::timestamp, interval '7 days') d
    where d::date >= from_week
  ),
  m as (select id, full_name from public.members where active and role = 'member' and public.is_active()),
  tg as (
    select m.id,
      sum(coalesce(t.outreach, 200)) o, sum(coalesce(t.booked, 20)) b, sum(coalesce(t.showed, 14)) s,
      sum(coalesce(t.closed, 5)) c, sum(coalesce(t.revenue, 200000)) r, count(*) n
    from m cross join w
    left join lateral (
      select * from public.targets x where x.member_id = m.id and x.week_start <= w.week_start
      order by x.week_start desc limit 1) t on true
    group by m.id
  ),
  e as (
    select m.id,
      coalesce(sum(x.outreach), 0) o, coalesce(sum(x.booked), 0) b, coalesce(sum(x.showed), 0) s,
      coalesce((array_agg(x.pipeline order by x.week_start desc) filter (where x.id is not null))[1], 0)::bigint p,
      coalesce(sum(x.closed), 0) c, coalesce(sum(x.denied), 0) d,
      coalesce(sum(x.revenue) filter (where x.revenue_approved), 0) r,
      coalesce(sum(x.revenue) filter (where not x.revenue_approved), 0) rp,
      count(x.id) filter (where x.status = 'submitted') sub
    from m left join public.weekly_entries x
      on x.member_id = m.id and x.week_start in (select week_start from w)
    group by m.id
  ),
  s as (
    select m.id, m.full_name, e.o, e.b, e.s, e.p, e.c, e.d, e.r, e.rp,
      tg.o t_o, tg.b t_b, tg.s t_s, tg.c t_c, tg.r t_r, e.sub, tg.n,
      round(
        40 * coalesce(least(e.r / nullif(tg.r, 0), 1), 1) +
        25 * coalesce(least(e.c::numeric / nullif(tg.c, 0), 1), 1) +
        15 * coalesce(least(e.s::numeric / nullif(tg.s, 0), 1), 1) +
        10 * coalesce(least(e.b::numeric / nullif(tg.b, 0), 1), 1) +
        10 * coalesce(least(e.o::numeric / nullif(tg.o, 0), 1), 1))::int score
    from m join e on e.id = m.id join tg on tg.id = m.id
  )
  select id, full_name, o, b, s, p, c, d, r, rp, t_o, t_b, t_s, t_c, t_r, sub, n, score,
    case
      when score >= 90 then 'top'
      when score >= 70 then 'track'
      when id = auth.uid() or public.is_admin() then case when score >= 50 then 'push' else 'support' end
    end
  from s order by score desc, r desc, full_name
$$;


-- ===== Daily entries: each one adds into that week's weekly entry automatically =====
create table public.daily_entries (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  entry_date date not null,
  outreach int not null default 0 check (outreach >= 0),
  booked int not null default 0 check (booked >= 0),
  showed int not null default 0 check (showed >= 0),
  closed int not null default 0 check (closed >= 0),
  denied int not null default 0 check (denied >= 0),
  revenue numeric(14,2) not null default 0 check (revenue >= 0),
  reasons jsonb not null default '{}'::jsonb,
  comment text not null default '',
  created_at timestamptz not null default now()
);
create index daily_entries_member_date on public.daily_entries (member_id, entry_date);

create function public.check_daily() returns trigger language plpgsql set search_path = '' as $$
declare total int; bad int; today date;
begin
  select (now() at time zone s.timezone)::date into today from public.settings s;
  if new.entry_date > today then raise exception 'You cannot add an entry for a future date'; end if;
  if jsonb_typeof(new.reasons) <> 'object' then raise exception 'Invalid denial reasons'; end if;
  select count(*) into bad from jsonb_each(new.reasons) r
   where r.key not in ('Price','Timing','No need','Chose competitor','No response','Other')
      or jsonb_typeof(r.value) <> 'number' or (r.value #>> '{}') !~ '^[0-9]{1,6}$';
  if bad > 0 then raise exception 'Invalid denial reasons'; end if;
  select coalesce(sum((r.value #>> '{}')::int), 0) into total from jsonb_each(new.reasons) r;
  if total <> new.denied then raise exception 'Denial reasons (%) must add up to denied meets (%)', total, new.denied; end if;
  if coalesce((new.reasons ->> 'Other')::int, 0) > 0 and length(trim(new.comment)) = 0 then
    raise exception 'Add a comment for "Other"';
  end if;
  return new;
end $$;
create trigger check_daily before insert or update on public.daily_entries
  for each row execute function public.check_daily();

-- Recomputes the weekly totals from the days. Pipeline and submit status are left alone.
create function public.recompute_week() returns trigger language plpgsql security definer set search_path = '' as $$
declare m uuid; d date; w date; r record; rs jsonb; cm text;
begin
  if tg_op = 'DELETE' then m := old.member_id; d := old.entry_date; else m := new.member_id; d := new.entry_date; end if;
  w := d - (extract(isodow from d)::int - 1);
  select count(*) n, coalesce(sum(outreach),0) o, coalesce(sum(booked),0) b, coalesce(sum(showed),0) s,
         coalesce(sum(closed),0) c, coalesce(sum(denied),0) dn, coalesce(sum(revenue),0) rv
    into r from public.daily_entries where member_id = m and entry_date between w and w + 6;
  if r.n = 0 then return null; end if;
  select coalesce(jsonb_object_agg(k, s), '{}'::jsonb) into rs from (
    select j.key k, sum(j.value::int) s from public.daily_entries e, jsonb_each_text(e.reasons) j
    where e.member_id = m and e.entry_date between w and w + 6 group by j.key having sum(j.value::int) > 0) x;
  select coalesce(string_agg(to_char(entry_date, 'DD Mon') || ': ' || trim(comment), E'\n' order by entry_date, id), '')
    into cm from public.daily_entries where member_id = m and entry_date between w and w + 6 and length(trim(comment)) > 0;
  insert into public.weekly_entries (member_id, week_start, outreach, booked, showed, closed, denied, revenue, reasons, comment)
  values (m, w, r.o, r.b, r.s, r.c, r.dn, r.rv, rs, cm)
  on conflict (member_id, week_start) do update set outreach = excluded.outreach, booked = excluded.booked,
    showed = excluded.showed, closed = excluded.closed, denied = excluded.denied, revenue = excluded.revenue,
    reasons = excluded.reasons, comment = excluded.comment;
  return null;
end $$;
create trigger recompute_week after insert or update or delete on public.daily_entries
  for each row execute function public.recompute_week();

alter table public.daily_entries enable row level security;
create policy daily_read on public.daily_entries for select to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid()));
create policy daily_insert on public.daily_entries for insert to authenticated
  with check (public.is_admin() or (public.is_active() and member_id = auth.uid()
    and public.week_open(entry_date - (extract(isodow from entry_date)::int - 1))));
create policy daily_delete on public.daily_entries for delete to authenticated
  using (public.is_admin() or (public.is_active() and member_id = auth.uid()
    and public.week_open(entry_date - (extract(isodow from entry_date)::int - 1))));
create policy daily_admin_update on public.daily_entries for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on public.members, public.targets, public.weekly_entries, public.leads, public.notes, public.daily_entries to authenticated;
grant select, update on public.settings to authenticated;
grant all on all tables in schema public to service_role;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_active(), public.is_admin(), public.current_week(), public.week_open(date), public.leaderboard(date, date) to authenticated, service_role;
