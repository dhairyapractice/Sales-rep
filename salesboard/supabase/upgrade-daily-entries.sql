-- Upgrade for an existing SalesBoard database: adds daily entries.
-- Run once in the Supabase SQL editor. Existing data is not changed.
alter table public.weekly_entries drop constraint if exists showed_within_booked;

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

grant select, insert, update, delete on public.daily_entries to authenticated;
grant all on public.daily_entries to service_role;
revoke execute on function public.check_daily(), public.recompute_week() from public, anon;
