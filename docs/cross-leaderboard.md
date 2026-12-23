# 英日跨服排行榜與跨服對戰

兩個 repo 的 `cross-leaderboard.js` 是同一份檔案，要一起改。SQL 只放在英文版 repo，兩版共用。

## 安裝
1. 在 Supabase SQL Editor 執行 `supabase-leaderboard-cross.sql`（一次即可，可重複執行）。
2. 合併兩個 repo 的 `claude/cross-leaderboard`。先合併、後執行 SQL 也不會壞：英、日分頁先讀舊資料，「全部（跨服）」顯示「還沒啟用」。

之後若重跑 `supabase-ja-setup.sql` 或 `supabase-setup-v2.7.sql`，要再跑一次這份 SQL，因為它們會把跨服房間的環境代號拿掉。如果資料表裡已經有跨服房間，日文版那份會直接報錯並整份取消，不會改到資料。

## 排行榜規則
- 「全部」用帳號合併：同一個帳號的英、日經驗值加總成一列，暱稱、頭像、稱號用最近更新的那一版。
- 換稱號、外框、頭像或暱稱：約 0.3 秒後上傳，並通知開著排行榜的人重讀。經驗值每 30 秒讀一次。
- 稱號框：成就稱號用 `data/titles.json` 的等級；商店稱號 t1～t3 銅、t4～t5 銀、t6～t7 金；等級稱號 Lv.1～4 銅、5～11 銀、12 以上金。
- 兩版名稱不同的稱號寫在 `cross-leaderboard.js` 的 `NAMES`，改稱號名稱時要同步。

## 跨服對戰怎麼接（遊戲畫面還沒做）
資料庫已經可以用。前端要做的事：

1. 加一個「英日跨服」選項，選了就改呼叫這支；其餘參數和現在相同：
```js
cloudClient.rpc('battle_room_enter_cross', {
  p_room_code: code,          // 隨機配對傳 null
  p_matchmaking: !!mm,
  p_lang: 'en',               // 日文版傳 'ja'
  p_stage: STAGE
})
// 回傳 room_id, room_code, role, status, peer_lang（對手的版本；還沒人加入時是 null）
```
2. 等待對手時每 2.5 秒的重複查詢，也要改呼叫同一支。
3. 頻道 `hero-english:room:<room_id>`、`battle_room_clock`、`battle_room_close` 直接沿用。
4. 各自用自己版本的題庫出題，只交換血量、連擊、角色等狀態，不要傳題目。

| 欄位 | 用途 |
|---|---|
| `battle_rooms.env` | `x` 跨服、`xstg` 跨服測試；原有 `pub`／`stg`／`ja`／`jstg` 不變 |
| `host_lang`、`guest_lang` | 雙方玩哪一版，`en` 或 `ja` |

隨機配對會先找玩另一版的人，沒有才配同一版。`claude/social-and-stats` 的角色統計目前不計入跨服房間。
