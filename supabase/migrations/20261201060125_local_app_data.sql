create table public.chats (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  title_edited boolean not null default false,
  updated_at timestamptz not null,
  last_asked_at timestamptz,
  provider text not null,
  model text not null,
  effort text not null,
  messages jsonb not null default '[]'::jsonb,
  constraint chats_provider_check check (provider in ('gemini', 'openai', 'anthropic')),
  constraint chats_effort_check check (effort in ('low', 'medium', 'high', 'xhigh', 'max')),
  constraint chats_messages_array check (jsonb_typeof(messages) = 'array')
);

create index chats_user_updated_idx on public.chats (user_id, updated_at desc);

create table public.chat_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active_chat_id text references public.chats (id) on delete set null
);

create table public.mcp_servers (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  transport text not null,
  command text not null default '',
  args jsonb not null default '[]'::jsonb,
  cwd text not null default '',
  url text not null default '',
  status text not null,
  session_id text,
  position integer not null default 0,
  constraint mcp_servers_transport_check check (transport in ('stdio', 'streamable-http')),
  constraint mcp_servers_status_check check (status in ('connected', 'disconnected')),
  constraint mcp_servers_args_array check (jsonb_typeof(args) = 'array'),
  constraint mcp_servers_position_check check (position >= 0)
);

create index mcp_servers_user_position_idx on public.mcp_servers (user_id, position);

create table public.inspector_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active_server_id text references public.mcp_servers (id) on delete set null
);

create table public.disabled_tools (
  user_id uuid not null references auth.users (id) on delete cascade,
  server_name text not null,
  tool_name text not null,
  primary key (user_id, server_name, tool_name)
);

alter table public.chats enable row level security;
alter table public.chat_state enable row level security;
alter table public.mcp_servers enable row level security;
alter table public.inspector_state enable row level security;
alter table public.disabled_tools enable row level security;

create policy chats_select on public.chats for select to authenticated using (user_id = (select auth.uid()));
create policy chats_insert on public.chats for insert to authenticated with check (user_id = (select auth.uid()));
create policy chats_update on public.chats for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy chats_delete on public.chats for delete to authenticated using (user_id = (select auth.uid()));

create policy chat_state_select on public.chat_state for select to authenticated using (user_id = (select auth.uid()));
create policy chat_state_insert on public.chat_state for insert to authenticated with check (user_id = (select auth.uid()));
create policy chat_state_update on public.chat_state for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy chat_state_delete on public.chat_state for delete to authenticated using (user_id = (select auth.uid()));

create policy mcp_servers_select on public.mcp_servers for select to authenticated using (user_id = (select auth.uid()));
create policy mcp_servers_insert on public.mcp_servers for insert to authenticated with check (user_id = (select auth.uid()));
create policy mcp_servers_update on public.mcp_servers for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy mcp_servers_delete on public.mcp_servers for delete to authenticated using (user_id = (select auth.uid()));

create policy inspector_state_select on public.inspector_state for select to authenticated using (user_id = (select auth.uid()));
create policy inspector_state_insert on public.inspector_state for insert to authenticated with check (user_id = (select auth.uid()));
create policy inspector_state_update on public.inspector_state for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy inspector_state_delete on public.inspector_state for delete to authenticated using (user_id = (select auth.uid()));

create policy disabled_tools_select on public.disabled_tools for select to authenticated using (user_id = (select auth.uid()));
create policy disabled_tools_insert on public.disabled_tools for insert to authenticated with check (user_id = (select auth.uid()));
create policy disabled_tools_update on public.disabled_tools for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy disabled_tools_delete on public.disabled_tools for delete to authenticated using (user_id = (select auth.uid()));

revoke all on table public.chats from anon, public;
revoke all on table public.chat_state from anon, public;
revoke all on table public.mcp_servers from anon, public;
revoke all on table public.inspector_state from anon, public;
revoke all on table public.disabled_tools from anon, public;

grant select, insert, update, delete on table public.chats to authenticated;
grant select, insert, update, delete on table public.chat_state to authenticated;
grant select, insert, update, delete on table public.mcp_servers to authenticated;
grant select, insert, update, delete on table public.inspector_state to authenticated;
grant select, insert, update, delete on table public.disabled_tools to authenticated;
