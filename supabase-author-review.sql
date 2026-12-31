-- 詞窮必敗日文版：單字「✓ 作者審查」欄位。整個專案執行一次，可重複執行。
-- 執行位置：Supabase → SQL Editor，整份貼上按 Run。需要先跑過 supabase-ja-setup.sql 和 supabase-admin.sql。
-- author_reviewed／reviewed_at 加在 word_overrides_ja（大家本來就讀得到），所以審過的標籤、難度、中文會直接同步給所有玩家。
-- 只有「擁有者」能打上或拿掉審查標記；其他管理員改了已審單字的中文、讀音或難度，標記會自動拿掉。
begin;

create table if not exists public.ai_decision_owner (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.ai_decision_owner enable row level security;
revoke all on public.ai_decision_owner from anon, authenticated;
insert into public.ai_decision_owner (user_id)
  select user_id from public.admins
  where not exists (select 1 from public.ai_decision_owner)
  order by created_at limit 1;

create or replace function public.is_decision_owner()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.ai_decision_owner where user_id = auth.uid()) $$;
revoke all on function public.is_decision_owner() from public, anon;
grant execute on function public.is_decision_owner() to authenticated;

alter table public.word_overrides_ja add column if not exists lv integer check (lv is null or lv between 0 and 4);
alter table public.word_overrides_ja add column if not exists author_reviewed boolean not null default false;
alter table public.word_overrides_ja add column if not exists reviewed_at timestamptz;

create or replace function public.guard_author_review_ja()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_decision_owner() then return new; end if;
  if tg_op = 'INSERT' then
    new.author_reviewed := false; new.reviewed_at := null;
  else
    new.author_reviewed := old.author_reviewed; new.reviewed_at := old.reviewed_at;
    if new.zh is distinct from old.zh or new.pos is distinct from old.pos or new.lv is distinct from old.lv then
      new.author_reviewed := false; new.reviewed_at := null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_author_review on public.word_overrides_ja;
create trigger guard_author_review before insert or update on public.word_overrides_ja
  for each row execute function public.guard_author_review_ja();

commit;

select u.email as 審查擁有者 from public.ai_decision_owner o join auth.users u on u.id = o.user_id;
