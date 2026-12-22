-- Wordless KO 日文版：Supabase 設定（和英文版共用同一個專案 rhlgufsaeymadzdczmns）
-- 用法：Supabase → SQL Editor → 整份貼上 → Run。可以重複執行，不會刪掉任何資料。
-- 前提：英文版已有 game_saves、hero_leaderboard、battle_rooms、admins、is_admin()；英文版 v2.19／v2.22 的 SQL 沒執行過也沒關係。
-- 做的事：
--   1. 建立日文版自己的資料表（*_ja），日文版的進度、排行、單字修改和英文版完全分開，不會互相覆蓋；
--   2. 對戰房間多兩種環境 ja（日文版）、jstg（日文測試版），隨機配對只會配到同一個版本的玩家；
--   英文版前端完全不用改，照常運作。

begin;

-- ---------- 1. 日文版存檔 ----------
create table if not exists public.game_saves_ja (like public.game_saves including all);
alter table public.game_saves_ja enable row level security;
revoke all on public.game_saves_ja from anon, authenticated;
grant select, insert, update, delete on public.game_saves_ja to authenticated;
drop policy if exists "ja saves own read" on public.game_saves_ja;
create policy "ja saves own read" on public.game_saves_ja for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ja saves own insert" on public.game_saves_ja;
create policy "ja saves own insert" on public.game_saves_ja for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ja saves own update" on public.game_saves_ja;
create policy "ja saves own update" on public.game_saves_ja for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "ja saves own delete" on public.game_saves_ja;
create policy "ja saves own delete" on public.game_saves_ja for delete to authenticated using (user_id = (select auth.uid()));
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_saves_ja') then
    execute 'alter publication supabase_realtime add table public.game_saves_ja';
  end if;
end $$;

-- ---------- 2. 日文版世界排行 ----------
create table if not exists public.hero_leaderboard_ja (like public.hero_leaderboard including all);
-- 英文版還沒執行 v2.22 SQL 時，這裡自己補上外框、稱號欄位（只動日文版的表）
alter table public.hero_leaderboard_ja add column if not exists frame_key text not null default 'fr0';
alter table public.hero_leaderboard_ja add column if not exists title_key text not null default 'auto';
alter table public.hero_leaderboard_ja enable row level security;
revoke all on public.hero_leaderboard_ja from anon, authenticated;
grant insert, update, delete, select on public.hero_leaderboard_ja to authenticated;
drop policy if exists "ja lb own read" on public.hero_leaderboard_ja;
create policy "ja lb own read" on public.hero_leaderboard_ja for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ja lb own insert" on public.hero_leaderboard_ja;
create policy "ja lb own insert" on public.hero_leaderboard_ja for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ja lb own update" on public.hero_leaderboard_ja;
create policy "ja lb own update" on public.hero_leaderboard_ja for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "ja lb own delete" on public.hero_leaderboard_ja;
create policy "ja lb own delete" on public.hero_leaderboard_ja for delete to authenticated using (user_id = (select auth.uid()));
create or replace view public.hero_leaderboard_public_ja with (security_barrier = true) as
  select nickname, avatar_key, score, frame_key, title_key from public.hero_leaderboard_ja;
revoke all on public.hero_leaderboard_public_ja from public, anon, authenticated;
grant select on public.hero_leaderboard_public_ja to anon, authenticated;

-- ---------- 3. 日文版單字覆寫（作者修改）＋ 同學送審 ----------
create table if not exists public.word_overrides_ja (
  w text primary key, pos text, zh text, ex text, exz text, tags text[],
  disabled boolean not null default false, updated_at timestamptz not null default now()
);
alter table public.word_overrides_ja add column if not exists w_display text;
alter table public.word_overrides_ja enable row level security;
revoke all on public.word_overrides_ja from anon, authenticated;
grant select on public.word_overrides_ja to anon, authenticated;
grant insert, update, delete on public.word_overrides_ja to authenticated;
drop policy if exists "ja wo read" on public.word_overrides_ja;
create policy "ja wo read" on public.word_overrides_ja for select to anon, authenticated using (true);
drop policy if exists "ja wo admin insert" on public.word_overrides_ja;
create policy "ja wo admin insert" on public.word_overrides_ja for insert to authenticated with check (public.is_admin());
drop policy if exists "ja wo admin update" on public.word_overrides_ja;
create policy "ja wo admin update" on public.word_overrides_ja for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "ja wo admin delete" on public.word_overrides_ja;
create policy "ja wo admin delete" on public.word_overrides_ja for delete to authenticated using (public.is_admin());

create table if not exists public.word_override_requests_ja (
  id bigint generated always as identity primary key,
  w text not null check (char_length(w) between 1 and 60),
  pos text check (pos is null or char_length(pos) <= 60),
  zh text check (zh is null or char_length(zh) <= 60),
  ex text check (ex is null or char_length(ex) <= 300),
  exz text check (exz is null or char_length(exz) <= 200),
  tags text[], disabled boolean,
  lv integer check (lv is null or lv between 0 and 4),
  user_id uuid default auth.uid(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz, reviewed_by uuid
);
alter table public.word_override_requests_ja enable row level security;
revoke all on public.word_override_requests_ja from anon, authenticated;
grant select, insert, update, delete on public.word_override_requests_ja to authenticated;
grant insert on public.word_override_requests_ja to anon;
drop policy if exists "ja wor insert" on public.word_override_requests_ja;
create policy "ja wor insert" on public.word_override_requests_ja for insert to anon, authenticated
  with check (status = 'pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists "ja wor read" on public.word_override_requests_ja;
create policy "ja wor read" on public.word_override_requests_ja for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ja wor admin update" on public.word_override_requests_ja;
create policy "ja wor admin update" on public.word_override_requests_ja for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "ja wor admin delete" on public.word_override_requests_ja;
create policy "ja wor admin delete" on public.word_override_requests_ja for delete to authenticated using (public.is_admin());

create or replace function public.admin_save_word_override_ja(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_w   text := lower(trim(coalesce(p->>'w', '')));
  v_row public.word_overrides_ja;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception '沒有管理員權限' using errcode = '42501';
  end if;
  if v_w = '' or char_length(v_w) > 60 then
    raise exception '單字長度必須是 1～60';
  end if;

  insert into public.word_overrides_ja as o (w, pos, zh, ex, exz, tags, disabled, w_display, updated_at)
  values (
    v_w,
    nullif(trim(p->>'pos'), ''), nullif(trim(p->>'zh'), ''), nullif(trim(p->>'ex'), ''), nullif(trim(p->>'exz'), ''),
    case when jsonb_typeof(p->'tags') = 'array' then array(select jsonb_array_elements_text(p->'tags')) else null end,
    coalesce((p->>'disabled')::boolean, false),
    nullif(trim(p->>'w_display'), ''),
    now()
  )
  on conflict (w) do update set
    pos        = excluded.pos,
    zh         = excluded.zh,
    ex         = excluded.ex,
    exz        = excluded.exz,
    tags       = excluded.tags,
    disabled   = excluded.disabled,
    w_display  = excluded.w_display,
    updated_at = now()
  returning * into v_row;

  if v_row.w is null then
    raise exception '沒有寫入任何資料（權限不足）';
  end if;

  insert into public.admin_actions (admin_id, action, target, detail)
  values (auth.uid(), 'word_override_save_ja', null,
          jsonb_build_object('w', v_row.w, 'w_display', v_row.w_display, 'zh', v_row.zh, 'disabled', v_row.disabled));

  return to_jsonb(v_row);
end $$;
revoke all on function public.admin_save_word_override_ja(jsonb) from public, anon;
grant execute on function public.admin_save_word_override_ja(jsonb) to authenticated;

-- ---------- 4. 對戰：多兩種環境 ja / jstg（只改 env 那一行，其餘和 v2.7 一樣） ----------
alter table public.battle_rooms add column if not exists env text not null default 'pub';
drop function if exists public.battle_room_enter(text, boolean);
alter table public.battle_rooms drop constraint if exists battle_rooms_env_chk;
alter table public.battle_rooms add constraint battle_rooms_env_chk check (env in ('pub','stg','ja','jstg'));

create or replace function public.battle_room_enter(p_room_code text default null, p_matchmaking boolean default false, p_env text default 'pub')
returns table(room_id uuid, room_code text, role text, status text)
language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_env text := case when p_env in ('stg','ja','jstg') then p_env else 'pub' end;
  v_room public.battle_rooms%rowtype;
  v_code text;
  v_role text;
begin
  if v_uid is null then raise exception '需要登入才能進行真人對戰'; end if;
  perform pg_advisory_xact_lock(hashtext('hero-english:battle-room-enter'));

  -- 1) 同一個帳號重新整理或短暫斷線：回到自己還沒結束的房間（前端每 2.5 秒會呼叫這支來確認同學是否已加入）
  select * into v_room from public.battle_rooms r
   where (r.host_id = v_uid or r.guest_id = v_uid)
     and r.env = v_env
     and r.status in ('waiting','playing') and r.expires_at > now()
   order by r.created_at desc limit 1 for update;
  if found then
    v_role := case when v_room.host_id = v_uid then 'host' else 'guest' end;
    return query select v_room.room_id, v_room.room_code, v_role, v_room.status;
    return;
  end if;

  if p_matchmaking then
    -- 2) 隨機配對：找同一 env 最早、尚未過期的等待房間加入
    select * into v_room from public.battle_rooms r
     where r.status = 'waiting' and r.guest_id is null and r.host_id <> v_uid and r.env = v_env and r.expires_at > now()
     order by r.created_at asc limit 1 for update;
    if found then
      update public.battle_rooms set guest_id = v_uid, status = 'playing', expires_at = now() + interval '2 hours'
       where public.battle_rooms.room_id = v_room.room_id returning * into v_room;
      return query select v_room.room_id, v_room.room_code, 'guest'::text, v_room.status;
      return;
    end if;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    while exists (select 1 from public.battle_rooms r where r.room_code = v_code) loop
      v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    end loop;
  else
    v_code := upper(regexp_replace(coalesce(p_room_code,''), '[^A-Z0-9]', '', 'g'));
    if length(v_code) < 4 or length(v_code) > 8 then raise exception '房間代碼格式錯誤'; end if;
    select * into v_room from public.battle_rooms r where r.room_code = v_code and r.env = v_env and r.expires_at > now() for update;
    if found then
      if v_room.status <> 'waiting' or v_room.guest_id is not null then raise exception '房間已滿或已結束'; end if;
      if v_room.host_id = v_uid then raise exception '這是你建立的房間，請等待同學加入'; end if;
      update public.battle_rooms set guest_id = v_uid, status = 'playing', expires_at = now() + interval '2 hours'
       where public.battle_rooms.room_id = v_room.room_id returning * into v_room;
      return query select v_room.room_id, v_room.room_code, 'guest'::text, v_room.status;
      return;
    end if;
    delete from public.battle_rooms r where r.room_code = v_code and r.env = v_env and r.expires_at <= now();
  end if;

  insert into public.battle_rooms(room_code, host_id, status, expires_at, env)
   values (v_code, v_uid, 'waiting', now() + interval '2 minutes', v_env) returning * into v_room;
  return query select v_room.room_id, v_room.room_code, 'host'::text, v_room.status;
end;
$function$;
revoke all on function public.battle_room_enter(text, boolean, text) from public, anon;
grant execute on function public.battle_room_enter(text, boolean, text) to authenticated;

-- ---------- 5. 管理後台（admin.html）用：日文版的送鑽石、審核單字 ----------
create or replace function public.admin_grant_diamonds_ja(
  p_amount   integer,
  p_user_id  uuid default null,
  p_nickname text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_admin   uuid := auth.uid();
  v_target  uuid;
  v_count   int;
  v_nick    text;
  v_old     int;
  v_new     int;
begin
  if v_admin is null or not public.is_admin() then
    raise exception '沒有管理員權限' using errcode = '42501';
  end if;
  if p_amount is null or p_amount = 0 or p_amount > 100000 or p_amount < -100000 then
    raise exception '鑽石數量必須是 1～100000（或 -100000～-1）';
  end if;
  if to_regclass('public.game_saves_ja') is null then
    raise exception '找不到 public.game_saves_ja 資料表';
  end if;

  if p_user_id is not null then
    v_target := p_user_id;
  else
    select count(*) into v_count from public.game_saves_ja
      where lower(trim(state->>'nick')) = lower(trim(p_nickname));
    if v_count = 0 then raise exception '找不到暱稱「%」的玩家', p_nickname; end if;
    if v_count > 1 then raise exception '暱稱「%」有 % 位玩家，請改用 user_id', p_nickname, v_count; end if;
    select user_id into v_target from public.game_saves_ja
      where lower(trim(state->>'nick')) = lower(trim(p_nickname)) limit 1;
  end if;

  select coalesce((state->>'dia')::int, 0), state->>'nick'
    into v_old, v_nick
    from public.game_saves_ja where user_id = v_target for update;
  if not found then raise exception '找不到這位玩家的雲端存檔（可能從未登入同步）'; end if;

  v_new := greatest(0, v_old + p_amount);
  update public.game_saves_ja
     set state = jsonb_set(state, '{dia}', to_jsonb(v_new), true),
         revision = revision + 1,
         updated_at = now()
   where user_id = v_target;

  insert into public.admin_actions (admin_id, action, target, target_nick, amount, detail)
  values (v_admin, 'grant_diamonds', v_target, v_nick, p_amount, jsonb_build_object('old', v_old, 'new', v_new));

  return jsonb_build_object('user_id', v_target, 'nickname', v_nick, 'old_dia', v_old, 'new_dia', v_new);
end $$;
revoke all on function public.admin_grant_diamonds_ja(integer, uuid, text) from public, anon;
grant execute on function public.admin_grant_diamonds_ja(integer, uuid, text) to authenticated;

create or replace function public.admin_review_word_request_ja(p_id bigint, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.word_override_requests_ja;
begin
  if not public.is_admin() then
    raise exception '沒有管理員權限';
  end if;

  select * into r from public.word_override_requests_ja where id = p_id for update;
  if not found then
    raise exception '找不到這筆申請';
  end if;
  if r.status <> 'pending' then
    return jsonb_build_object('status', r.status, 'msg', '這筆已經處理過了');
  end if;

  if p_approve then
    insert into public.word_overrides_ja as o (w, pos, zh, ex, exz, tags, disabled, updated_at)
    values (
      lower(r.w),
      r.pos, r.zh, r.ex, r.exz, r.tags,
      coalesce(r.disabled, false),
      now()
    )
    -- 只蓋有提供的欄位，沒提供的保留原本覆寫
    on conflict (w) do update set
      pos        = coalesce(r.pos, o.pos),
      zh         = coalesce(r.zh, o.zh),
      ex         = coalesce(r.ex, o.ex),
      exz        = coalesce(r.exz, o.exz),
      tags       = coalesce(r.tags, o.tags),
      disabled   = coalesce(r.disabled, o.disabled),
      updated_at = now();
  end if;

  update public.word_override_requests_ja
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_at = now(),
         reviewed_by = auth.uid()
   where id = p_id;

  insert into public.admin_actions (admin_id, action, target, detail)
  values (auth.uid(), case when p_approve then 'word_override_approve' else 'word_override_reject' end,
          r.user_id, jsonb_build_object('w', r.w, 'zh', r.zh, 'request_id', r.id));

  return jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'w', r.w);
end;
$$;

revoke all on function public.admin_review_word_request_ja(bigint, boolean) from public, anon;
grant execute on function public.admin_review_word_request_ja(bigint, boolean) to authenticated;

commit;

-- 檢查：select count(*) from public.game_saves_ja;  select * from public.hero_leaderboard_public_ja limit 5;
