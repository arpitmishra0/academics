-- Local only: passwords and user details on the stand-in auth.users table (Supabase keeps these itself).
alter table auth.users add column if not exists encrypted_password text;
alter table auth.users add column if not exists raw_user_meta_data jsonb not null default '{}';
alter table auth.users add column if not exists created_at timestamptz not null default now();
