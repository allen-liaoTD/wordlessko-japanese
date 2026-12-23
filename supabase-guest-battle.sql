-- 詞窮必敗：免登入真人對戰（英文版、日文版共用，整個專案執行一次；可重複執行）
-- 1. 讓沒登入的人使用 wko-g: 開頭的對戰頻道（只有配對和對戰訊息，不碰任何玩家資料）。
--    Realtime 關掉「Allow public access」的專案，一定要執行這一段，訪客才連得到真人。
-- 2. 如果有開匿名登入（Authentication → Sign In / Providers → Allow anonymous sign-ins）：
--    匿名帳號不能寫排行榜、雲端存檔、好友送禮和角色勝率，避免洗榜。
begin;

drop policy if exists "wko guest battle read" on realtime.messages;
create policy "wko guest battle read" on realtime.messages for select to anon, authenticated
  using (extension = 'broadcast' and realtime.topic() like 'wko-g:%');
drop policy if exists "wko guest battle write" on realtime.messages;
create policy "wko guest battle write" on realtime.messages for insert to anon, authenticated
  with check (extension = 'broadcast' and realtime.topic() like 'wko-g:%');

create or replace function public.block_anonymous_write()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  if coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception '訪客不能寫入這份資料，請先綁定 Email' using errcode = '42501';
  end if;
  return new;
end;
$function$;

do $$
declare t text;
begin
  foreach t in array array['hero_leaderboard','hero_leaderboard_ja','game_saves','game_saves_ja',
                           'friend_gifts','friend_gifts_ja','hero_stat_rooms','hero_stat_guard'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists block_anonymous_write on public.%I', t);
      execute format('create trigger block_anonymous_write before insert or update on public.%I for each row execute function public.block_anonymous_write()', t);
    end if;
  end loop;
end $$;

commit;
