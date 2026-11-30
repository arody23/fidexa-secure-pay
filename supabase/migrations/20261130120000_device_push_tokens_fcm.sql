-- FCM device tokens: enable/disable without dropping history.
alter table public.device_push_tokens
  add column if not exists enabled boolean not null default true,
  add column if not exists invalidated_at timestamptz;

create index if not exists device_push_tokens_user_enabled_idx
  on public.device_push_tokens (user_id)
  where enabled = true;
