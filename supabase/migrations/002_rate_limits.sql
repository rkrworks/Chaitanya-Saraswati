create table if not exists public.sync_rate_limits (
  bucket_key text primary key,
  hit_count integer not null default 1,
  window_start timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sync_rate_limits enable row level security;
alter table public.sync_rate_limits force row level security;

revoke all on public.sync_rate_limits from public, anon, authenticated;

create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_ms integer)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.sync_rate_limits%rowtype;
  v_elapsed_ms double precision;
  v_retry integer;
begin
  loop
    select * into v_row
    from public.sync_rate_limits
    where bucket_key = p_key
    for update;

    if found then
      v_elapsed_ms := extract(epoch from (v_now - v_row.window_start)) * 1000.0;
      if v_elapsed_ms >= p_window_ms then
        update public.sync_rate_limits
        set hit_count = 1,
            window_start = v_now,
            updated_at = v_now
        where bucket_key = p_key;
        return query select true, 0;
        return;
      elsif v_row.hit_count >= p_limit then
        v_retry := greatest(1, ceil((p_window_ms - v_elapsed_ms) / 1000.0)::integer);
        return query select false, v_retry;
        return;
      else
        update public.sync_rate_limits
        set hit_count = v_row.hit_count + 1,
            updated_at = v_now
        where bucket_key = p_key;
        return query select true, 0;
        return;
      end if;
    end if;

    begin
      insert into public.sync_rate_limits (bucket_key, hit_count, window_start, updated_at)
      values (p_key, 1, v_now, v_now);
      return query select true, 0;
      return;
    exception when unique_violation then
      null;
    end;
  end loop;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
