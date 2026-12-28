-- Buyer/seller conversations for Malawi Market.
-- Additive migration: participant-only RLS, invoker RPCs, and a private timestamp trigger.

create table if not exists public.market_conversations (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid not null references auth.users(id) on delete cascade,
  seller_user_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references public.market_sellers(id) on delete cascade,
  product_id uuid not null references public.market_products(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint market_conversations_not_self check (buyer_user_id <> seller_user_id),
  constraint market_conversations_unique_product_thread unique (buyer_user_id, seller_user_id, product_id)
);

create table if not exists public.market_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.market_conversations(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists market_conversations_buyer_recent_idx
  on public.market_conversations (buyer_user_id, last_message_at desc);
create index if not exists market_conversations_seller_recent_idx
  on public.market_conversations (seller_user_id, last_message_at desc);
create index if not exists market_messages_conversation_recent_idx
  on public.market_messages (conversation_id, created_at);

alter table public.market_conversations enable row level security;
alter table public.market_messages enable row level security;

revoke all on public.market_conversations from anon, public;
revoke all on public.market_messages from anon, public;
grant select, insert on public.market_conversations to authenticated;
grant select, insert on public.market_messages to authenticated;
grant update (read_at) on public.market_messages to authenticated;

drop policy if exists "Conversation participants can read threads" on public.market_conversations;
create policy "Conversation participants can read threads"
on public.market_conversations for select to authenticated
using ((select auth.uid()) = buyer_user_id or (select auth.uid()) = seller_user_id);

drop policy if exists "Buyers can start chats for active listings" on public.market_conversations;
create policy "Buyers can start chats for active listings"
on public.market_conversations for insert to authenticated
with check (
  buyer_user_id = (select auth.uid())
  and buyer_user_id <> seller_user_id
  and exists (
    select 1
    from public.market_products p
    join public.market_sellers s on s.id = p.seller_id
    where p.id = market_conversations.product_id
      and p.seller_id = market_conversations.seller_id
      and s.auth_user_id = market_conversations.seller_user_id
      and p.status = 'published'
      and s.status = 'active'
  )
);

drop policy if exists "Participants can read conversation messages" on public.market_messages;
create policy "Participants can read conversation messages"
on public.market_messages for select to authenticated
using (
  exists (
    select 1 from public.market_conversations c
    where c.id = market_messages.conversation_id
      and (select auth.uid()) in (c.buyer_user_id, c.seller_user_id)
  )
);

drop policy if exists "Participants can send their own messages" on public.market_messages;
create policy "Participants can send their own messages"
on public.market_messages for insert to authenticated
with check (
  sender_user_id = (select auth.uid())
  and exists (
    select 1 from public.market_conversations c
    where c.id = market_messages.conversation_id
      and (select auth.uid()) in (c.buyer_user_id, c.seller_user_id)
  )
);

drop policy if exists "Participants can mark received messages read" on public.market_messages;
create policy "Participants can mark received messages read"
on public.market_messages for update to authenticated
using (
  sender_user_id <> (select auth.uid())
  and exists (
    select 1 from public.market_conversations c
    where c.id = market_messages.conversation_id
      and (select auth.uid()) in (c.buyer_user_id, c.seller_user_id)
  )
)
with check (
  sender_user_id <> (select auth.uid())
  and exists (
    select 1 from public.market_conversations c
    where c.id = market_messages.conversation_id
      and (select auth.uid()) in (c.buyer_user_id, c.seller_user_id)
  )
);

create or replace function public.start_market_conversation(p_product_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_buyer uuid := auth.uid();
  v_seller_id uuid;
  v_seller_user_id uuid;
  v_conversation_id uuid;
begin
  if v_buyer is null then
    raise exception 'Sign in before messaging a seller';
  end if;

  select p.seller_id, s.auth_user_id
    into v_seller_id, v_seller_user_id
  from public.market_products p
  join public.market_sellers s on s.id = p.seller_id
  where p.id = p_product_id
    and p.status = 'published'
    and s.status = 'active';

  if v_seller_id is null or v_seller_user_id is null then
    raise exception 'This listing is not available for messaging';
  end if;
  if v_buyer = v_seller_user_id then
    raise exception 'You cannot message your own store';
  end if;

  insert into public.market_conversations (buyer_user_id, seller_user_id, seller_id, product_id)
  values (v_buyer, v_seller_user_id, v_seller_id, p_product_id)
  on conflict (buyer_user_id, seller_user_id, product_id) do nothing;

  select id into v_conversation_id
  from public.market_conversations
  where buyer_user_id = v_buyer
    and seller_user_id = v_seller_user_id
    and product_id = p_product_id;

  return v_conversation_id;
end;
$$;

revoke all on function public.start_market_conversation(uuid) from public, anon;
grant execute on function public.start_market_conversation(uuid) to authenticated;

-- Trigger helper is kept in a non-exposed schema; clients cannot invoke it.
create schema if not exists market_internal;
revoke all on schema market_internal from public, anon, authenticated;

create or replace function market_internal.market_update_conversation_timestamp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.market_conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

revoke all on function market_internal.market_update_conversation_timestamp() from public, anon, authenticated;

drop trigger if exists market_messages_update_conversation_timestamp on public.market_messages;
create trigger market_messages_update_conversation_timestamp
after insert on public.market_messages
for each row execute function market_internal.market_update_conversation_timestamp();

create or replace function public.mark_market_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.market_conversations c
    where c.id = p_conversation_id
      and (select auth.uid()) in (c.buyer_user_id, c.seller_user_id)
  ) then
    raise exception 'Conversation not found';
  end if;

  update public.market_messages
  set read_at = now()
  where conversation_id = p_conversation_id
    and sender_user_id <> (select auth.uid())
    and read_at is null;
end;
$$;

revoke all on function public.mark_market_conversation_read(uuid) from public, anon;
grant execute on function public.mark_market_conversation_read(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'market_messages'
    ) then
      alter publication supabase_realtime add table public.market_messages;
    end if;
  end if;
end;
$$;
