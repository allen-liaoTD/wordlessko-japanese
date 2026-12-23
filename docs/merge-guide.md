# 上線步驟

> **2026-12-23 已上線：** 英文版 v2.32、日文版 日 v1.5。第 4 步已完成，本頁留作 SQL 清單與退回步驟參考。
>
> 真人對戰連不上時，看對戰頁下方的「連線：…」，點開有最近的連線紀錄；瀏覽器 console 也會印 `[對戰連線]`。

英、日兩個 repo 都用 `claude/merge-dryrun-all`。它已經包含所有要上線的功能，**其他分支不用再合併**。

## 1. 先跑 SQL（Supabase → SQL Editor，照順序貼上執行）

兩版共用同一個 Supabase，每份執行一次就好，跑過的可以跳過。

| 順序 | 檔案 | 在哪個 repo | 用途 |
|---|---|---|---|
| 1 | `supabase-friend-gifts-v2.30.sql` | 英文版 | 英文版好友送禮 |
| 2 | `supabase-ja-friend-gifts.sql` | 日文版 | 日文版好友送禮 |
| 3 | `supabase-hero-stats.sql` | 英文版 | 角色勝率統計 |
| 4 | `supabase-leaderboard-cross.sql` | 英文版 | 英日跨服排行 |
| 5 | `supabase-word-reports.sql` | 兩邊都有，跑一次 | 單字回報 |
| 6 | `supabase-guest-battle.sql` | 兩邊都有，跑一次 | 免登入真人對戰；**放最後** |

前提是以前的 `supabase-setup-v2.7.sql`、`supabase-admin.sql`、`supabase-ja-setup.sql` 都跑過。不要重跑 `supabase-ja-setup.sql`；如果重跑了，第 4 份要再跑一次。

## 2. Supabase 設定

不用改。跑完第 6 份 SQL，訪客就能和真人對戰。

「匿名登入」（Authentication → Sign In / Providers → Allow anonymous sign-ins）可開可不開，建議先不開：不開也能對戰，還不會累積一堆匿名帳號。

## 3. 上線前用兩支手機試

先用測試頁或本機打開這個分支，兩支手機都不要登入：

1. 兩支都輸入同一個房間代碼 → 看到對方的名字，血量會同步。
2. 兩支都按「隨機配對」→ 配到彼此。
3. 只用一支按「隨機配對」→ 約 18 秒後換電腦對手。

分支還沒上線、沒辦法用手機開的話，合併後馬上試，有問題照第 5 步退回。

## 4. 合併到 main（先日文版，沒問題再英文版）

GitHub → Pull requests → New → base 選 `main`、compare 選 `claude/merge-dryrun-all` → Create → 按 **Create a merge commit**（不要選 Squash）。約 1～2 分鐘後網站會更新，重新整理看右下角版本：英文版 `v2.32`、日文版 `日 v1.5`。

如果 GitHub 顯示有衝突，代表 `main` 又有新的修改，先不要按，請 Claude 重新整合。

## 5. 出問題時退回

到剛才的 Pull request 按 **Revert**，再合併它產生的新 PR。SQL 不用退，舊版網頁也能正常用。
