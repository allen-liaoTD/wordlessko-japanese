-- ============================================================
-- 單字問題回報（英文版、日文版共用，整個專案只要執行 1 次）
-- 貼到 Supabase → SQL Editor → Run。可以重複執行，不會清掉資料。
-- 前提：已執行過 supabase-admin.sql（admins / is_admin / word_overrides / admin_actions）
--
-- 做了什麼：
--   1. 新增 word_reports：玩家回報的單字問題（lang 分 en／ja）
--   2. submit_word_report：玩家唯一的寫入方式；只會新增一筆「待審」，不會動到題庫
--   3. admin_resolve_word_report：管理員結案（修好了／全服下架／不處理）
--   4. word_overrides、word_overrides_ja 加 lv 欄位：管理員改的難度可以同步給所有玩家
-- 防惡意：玩家不管回報幾次，都只影響自己的手機；全服下架只有 public.admins 名單的人能做。
-- ============================================================
begin;

create table if not exists public.word_reports (
  id          bigint generated always as identity primary key,
  lang        text not null check (lang in ('en','ja')),
  w           text not null check (char_length(w) between 1 and 60),
  w_show      text check (char_length(w_show) <= 60),
  zh          text check (char_length(zh) <= 60),
  pos         text check (char_length(pos) <= 40),
  lv          integer check (lv between 0 and 4),
  kind        text not null check (kind in ('content','level','other')),
  note        text not null default '' check (char_length(note) <= 200),
  player_uid  text not null default '' check (char_length(player_uid) <= 40),
  user_id     uuid references auth.users(id) on delete set null,
  status      text not null default 'pending' check (status in ('pending','fixed','removed','dismissed')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);
create index if not exists word_reports_list_idx on public.word_reports (lang, status, created_at desc);
create index if not exists word_reports_uid_idx  on public.word_reports (player_uid, created_at desc);
-- 同一個人對同一個字、同一類問題，待審中只留 1 筆
create unique index if not exists word_reports_once_idx on public.word_reports (lang, w, kind, player_uid) where status = 'pending';

alter table public.word_reports enable row level security;
revoke all on public.word_reports from anon, authenticated;
grant select on public.word_reports to authenticated;
drop policy if exists "word_reports admin read" on public.word_reports;
create policy "word_reports admin read" on public.word_reports for select to authenticated using (public.is_admin());
-- 沒有 insert／update／delete 權限：新增、結案都只能走下面兩個函式

-- 難度覆寫（空白＝沿用原本難度）
alter table if exists public.word_overrides    add column if not exists lv integer check (lv between 0 and 4);
alter table if exists public.word_overrides_ja add column if not exists lv integer check (lv between 0 and 4);

-- ---------- 玩家送出回報（訪客也可以） ----------
create or replace function public.submit_word_report(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_lang text := coalesce(p->>'lang', '');
  v_w    text := lower(trim(coalesce(p->>'w', '')));
  v_kind text := coalesce(p->>'kind', '');
  v_note text := left(trim(coalesce(p->>'note', '')), 200);
  v_pid  text := left(coalesce(p->>'uid', ''), 40);
begin
  if v_lang not in ('en','ja') or v_kind not in ('content','level','other') or char_length(v_w) not between 1 and 60 then
    raise exception '回報內容不正確';
  end if;
  if v_kind = 'other' and v_note = '' then raise exception '請填寫說明'; end if;
  -- 防洗版：同一位玩家 24 小時最多 40 筆；所有沒登入的玩家合計 2000 筆
  if (v_pid <> '' or v_uid is not null) and (select count(*) from public.word_reports
        where created_at > now() - interval '24 hours'
          and ((v_pid <> '' and player_uid = v_pid) or (v_uid is not null and user_id = v_uid))) >= 40 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  if v_uid is null and (select count(*) from public.word_reports
        where created_at > now() - interval '24 hours' and user_id is null) >= 2000 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;

  insert into public.word_reports (lang, w, w_show, zh, pos, lv, kind, note, player_uid, user_id)
  values (v_lang, v_w, left(p->>'w_show', 60), left(p->>'zh', 60), left(p->>'pos', 40),
          case when p->>'lv' ~ '^[0-4]$' then (p->>'lv')::int end, v_kind, v_note, v_pid, v_uid)
  on conflict (lang, w, kind, player_uid) where status = 'pending' do nothing;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.submit_word_report(jsonb) from public;
grant execute on function public.submit_word_report(jsonb) to anon, authenticated;

-- ---------- 管理員結案：這個字所有待審回報一起結案；removed 同時全服下架 ----------
create or replace function public.admin_resolve_word_report(p_lang text, p_w text, p_action text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_w text := lower(trim(coalesce(p_w, '')));
  v_n integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception '沒有管理員權限' using errcode = '42501';
  end if;
  if p_lang is null or p_lang not in ('en','ja') or p_action is null or p_action not in ('fixed','removed','dismissed')
     or char_length(v_w) not between 1 and 60 then
    raise exception '結案內容不正確';
  end if;

  if p_action = 'removed' then
    -- 只把 disabled 打開，原本改過的中文、例句都保留，之後可以在後台取消停用
    if p_lang = 'ja' then
      insert into public.word_overrides_ja (w, disabled, updated_at) values (v_w, true, now())
      on conflict (w) do update set disabled = true, updated_at = now();
    else
      insert into public.word_overrides (w, disabled, updated_at) values (v_w, true, now())
      on conflict (w) do update set disabled = true, updated_at = now();
    end if;
  end if;

  update public.word_reports set status = p_action, reviewed_at = now(), reviewed_by = auth.uid()
   where lang = p_lang and w = v_w and status = 'pending';
  get diagnostics v_n = row_count;

  insert into public.admin_actions (admin_id, action, target, amount, detail)
  values (auth.uid(), 'word_report_' || p_action, null, v_n, jsonb_build_object('lang', p_lang, 'w', v_w));
  return jsonb_build_object('ok', true, 'closed', v_n);
end $$;
revoke all on function public.admin_resolve_word_report(text, text, text) from public, anon;
grant execute on function public.admin_resolve_word_report(text, text, text) to authenticated;

commit;

-- 檢查：select lang, status, count(*) from public.word_reports group by 1, 2;
