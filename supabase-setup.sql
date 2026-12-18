-- Run once in your Supabase project: Dashboard -> SQL Editor -> New query -> paste -> Run.
create table if not exists public.scan_reports (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  created_at timestamptz not null default now(),
  report jsonb not null,
  primary key (user_id, id)
);

alter table public.scan_reports enable row level security;

-- Each signed-in user can only read and change their own scans.
drop policy if exists "own scans" on public.scan_reports;
create policy "own scans" on public.scan_reports
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
