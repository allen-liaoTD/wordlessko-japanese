-- ============================================================
-- 詞窮必敗 日文版 v1.3 增量 SQL：好友每日送禮（每天送好友 1 張抽獎券）
-- 操作：Supabase → SQL Editor → 貼上本檔全部內容 → Run（可重複執行，不會清掉資料）。
-- 前提：已有 public.game_saves_ja（雲端存檔，user_id + state jsonb）。
-- 規則（全部在資料庫裡檢查，前端改不掉）：
--   1. 送禮要登入；寄件人的玩家 ID 必須是自己雲端存檔裡的 uid。
--   2. 每個帳號每天（台灣時間）最多送 5 位好友，同一位好友一天只能送 1 次。
--   3. 每位玩家每天最多收 10 份（防止開小帳號灌券）。
--   4. 領取要登入，而且玩家 ID 必須是自己雲端存檔裡的 uid；同一份禮物只能領一次。
--   5. 資料表不開放直接讀寫，只能透過下面三個函式。
-- ============================================================
begin;

create table if not exists public.friend_gifts_ja (
  id          bigserial primary key,
  from_user   uuid not null references auth.users(id) on delete cascade,
  from_uid    text not null check (from_uid ~ '^[0-9a-f]{12}$'),
  from_name   text not null default '',
  to_uid      text not null check (to_uid ~ '^[0-9a-f]{12}$'),
  gift_day    date not null,
  tickets     int  not null default 1 check (tickets = 1),
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  claimed_by  uuid references auth.users(id) on delete set null,
  unique (from_user, to_uid, gift_day)
);
comment on table public.friend_gifts_ja is '詞窮必敗 好友每日送禮（抽獎券）；只能透過 friend_gift_*_ja 函式讀寫';
create index if not exists friend_gifts_ja_to_open on public.friend_gifts_ja (to_uid) where claimed_at is null;
create index if not exists friend_gifts_ja_from_day on public.friend_gifts_ja (from_user, gift_day);

alter table public.friend_gifts_ja enable row level security;
revoke all on public.friend_gifts_ja from anon, authenticated;

-- 送禮
create or replace function public.friend_gift_send_ja(p_to_uid text, p_from_uid text, p_from_name text default '')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_me  uuid := auth.uid();
  v_day date := (now() at time zone 'Asia/Taipei')::date;
  v_sent int; v_recv int; v_row public.friend_gifts_ja;
begin
  if v_me is null then raise exception '請先登入帳號才能送禮' using errcode = '42501'; end if;
  if p_to_uid !~ '^[0-9a-f]{12}$' or p_from_uid !~ '^[0-9a-f]{12}$' then raise exception '玩家 ID 格式不對'; end if;
  if p_to_uid = p_from_uid then raise exception '不能送給自己'; end if;
  if not exists (select 1 from public.game_saves_ja where user_id = v_me and state->>'uid' = p_from_uid) then
    raise exception '請先讓存檔同步到雲端再送禮';
  end if;
  perform pg_advisory_xact_lock(hashtext('friend_gift_ja:' || v_me::text));   -- 同一個帳號同時按很多次也不會超過上限
  if exists (select 1 from public.friend_gifts_ja where from_user = v_me and to_uid = p_to_uid and gift_day = v_day) then
    raise exception '今天已經送過這位好友了';
  end if;
  select count(*) into v_sent from public.friend_gifts_ja where from_user = v_me and gift_day = v_day;
  if v_sent >= 5 then raise exception '今天已經送 5 位好友了，明天再送'; end if;
  perform pg_advisory_xact_lock(hashtext('friend_gift_to_ja:' || p_to_uid));
  select count(*) into v_recv from public.friend_gifts_ja where to_uid = p_to_uid and gift_day = v_day;
  if v_recv >= 10 then raise exception '對方今天收到的禮物已經滿了'; end if;
  insert into public.friend_gifts_ja (from_user, from_uid, from_name, to_uid, gift_day)
  values (v_me, p_from_uid, left(coalesce(p_from_name, ''), 12), p_to_uid, v_day)
  returning * into v_row;
  return jsonb_build_object('id', v_row.id, 'to_uid', v_row.to_uid, 'day', v_row.gift_day, 'sent_today', v_sent + 1);
end $$;

-- 今天送了哪些人（換裝置也看得到）
create or replace function public.friend_gift_status_ja()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_me uuid := auth.uid(); v_day date := (now() at time zone 'Asia/Taipei')::date;
begin
  if v_me is null then raise exception '請先登入帳號' using errcode = '42501'; end if;
  return jsonb_build_object('day', v_day, 'sent',
    coalesce((select jsonb_agg(to_uid order by id) from public.friend_gifts_ja where from_user = v_me and gift_day = v_day), '[]'::jsonb));
end $$;

-- 領取所有還沒領的禮物（同一份只會回傳一次）
create or replace function public.friend_gift_claim_ja(p_my_uid text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_me uuid := auth.uid(); v_out jsonb;
begin
  if v_me is null then raise exception '請先登入帳號' using errcode = '42501'; end if;
  if p_my_uid !~ '^[0-9a-f]{12}$' then raise exception '玩家 ID 格式不對'; end if;
  if not exists (select 1 from public.game_saves_ja where user_id = v_me and state->>'uid' = p_my_uid) then
    raise exception '請先讓存檔同步到雲端再領禮物';
  end if;
  with c as (
    update public.friend_gifts_ja set claimed_at = now(), claimed_by = v_me
     where to_uid = p_my_uid and claimed_at is null
     returning id, from_uid, from_name, tickets, gift_day
  ) select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from_uid', from_uid, 'from_name', from_name, 'n', tickets, 'day', gift_day) order by id), '[]'::jsonb)
      into v_out from c;
  return v_out;
end $$;

revoke all on function public.friend_gift_send_ja(text, text, text) from public, anon;
revoke all on function public.friend_gift_status_ja() from public, anon;
revoke all on function public.friend_gift_claim_ja(text) from public, anon;
grant execute on function public.friend_gift_send_ja(text, text, text) to authenticated;
grant execute on function public.friend_gift_status_ja() to authenticated;
grant execute on function public.friend_gift_claim_ja(text) to authenticated;

commit;
