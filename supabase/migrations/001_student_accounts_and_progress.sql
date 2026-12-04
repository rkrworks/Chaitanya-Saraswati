create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  roll_no text check (roll_no is null or roll_no ~ '^[0-9A-Za-z-]{4,24}$'),
  branch text not null default 'IT' check (branch in ('CSE', 'IT', 'CIC', 'CSM', 'CSE-IoT', 'AI&DS')),
  section text check (section is null or char_length(section) <= 16),
  semester smallint not null default 1 check (semester = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version smallint not null default 3,
  payload jsonb not null default '{}'::jsonb check (octet_length(payload::text) <= 524288),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_attempt_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_code text not null check (char_length(course_code) between 4 and 16),
  kind text not null check (kind in ('mcq', 'revision')),
  unit_no smallint,
  score smallint not null check (score >= 0),
  total smallint not null check (total > 0 and score <= total),
  seconds integer not null check (seconds >= 0),
  attempted_at timestamptz not null default now()
);

create table if not exists public.sync_audit_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (char_length(action) between 2 and 64),
  client_rev bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_attempt_logs_user on public.quiz_attempt_logs (user_id, attempted_at desc);
create index if not exists idx_sync_audit_log_user on public.sync_audit_log (user_id, created_at desc);

drop trigger if exists trg_student_profiles_updated_at on public.student_profiles;
create trigger trg_student_profiles_updated_at
before update on public.student_profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_student_progress_updated_at on public.student_progress;
create trigger trg_student_progress_updated_at
before update on public.student_progress
for each row execute function public.set_updated_at();

alter table public.student_profiles enable row level security;
alter table public.student_profiles force row level security;

alter table public.student_progress enable row level security;
alter table public.student_progress force row level security;

alter table public.quiz_attempt_logs enable row level security;
alter table public.quiz_attempt_logs force row level security;

alter table public.sync_audit_log enable row level security;
alter table public.sync_audit_log force row level security;

revoke all on public.student_profiles from anon;
revoke all on public.student_progress from anon;
revoke all on public.quiz_attempt_logs from anon;
revoke all on public.sync_audit_log from anon;

grant select, insert, update, delete on public.student_profiles to authenticated;
grant select, insert, update, delete on public.student_progress to authenticated;
grant select, insert, update, delete on public.quiz_attempt_logs to authenticated;
grant select, insert, update, delete on public.sync_audit_log to authenticated;

drop policy if exists "profiles_select_own" on public.student_profiles;
create policy "profiles_select_own" on public.student_profiles
for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.student_profiles;
create policy "profiles_insert_own" on public.student_profiles
for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.student_profiles;
create policy "profiles_update_own" on public.student_profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.student_profiles;
create policy "profiles_delete_own" on public.student_profiles
for delete to authenticated using (auth.uid() = id);

drop policy if exists "progress_select_own" on public.student_progress;
create policy "progress_select_own" on public.student_progress
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "progress_insert_own" on public.student_progress;
create policy "progress_insert_own" on public.student_progress
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "progress_update_own" on public.student_progress;
create policy "progress_update_own" on public.student_progress
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "progress_delete_own" on public.student_progress;
create policy "progress_delete_own" on public.student_progress
for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "quiz_logs_select_own" on public.quiz_attempt_logs;
create policy "quiz_logs_select_own" on public.quiz_attempt_logs
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "quiz_logs_insert_own" on public.quiz_attempt_logs;
create policy "quiz_logs_insert_own" on public.quiz_attempt_logs
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "quiz_logs_update_own" on public.quiz_attempt_logs;
create policy "quiz_logs_update_own" on public.quiz_attempt_logs
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "quiz_logs_delete_own" on public.quiz_attempt_logs;
create policy "quiz_logs_delete_own" on public.quiz_attempt_logs
for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "audit_select_own" on public.sync_audit_log;
create policy "audit_select_own" on public.sync_audit_log
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "audit_insert_own" on public.sync_audit_log;
create policy "audit_insert_own" on public.sync_audit_log
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "audit_update_own" on public.sync_audit_log;
create policy "audit_update_own" on public.sync_audit_log
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "audit_delete_own" on public.sync_audit_log;
create policy "audit_delete_own" on public.sync_audit_log
for delete to authenticated using (auth.uid() = user_id);
