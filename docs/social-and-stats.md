# 社群預覽圖與角色統計：安裝步驟

下面 3 段程式碼**已經貼進 `index.html`**，留在這裡方便對照，不用再貼一次。還沒做的是：執行 SQL、合併到 `main`。

## 1. 社群分享預覽

`index.html` 的 `<head>`，`<title>` 下一行（已貼上）：

```html
<!-- 社群分享預覽（X / Threads / Facebook / LINE / Discord） -->
<meta name="description" content="免下載、免註冊，開網頁就能用日文單字對戰！JLPT N5～N1 單字，答對就攻擊，先把對手打到 0 滴血就贏。">
<link rel="canonical" href="https://allen-liaotd.github.io/wordlessko-japanese/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="詞窮必敗 Wordless KO">
<meta property="og:locale" content="zh_TW">
<meta property="og:url" content="https://allen-liaotd.github.io/wordlessko-japanese/">
<meta property="og:title" content="詞窮必敗 Wordless KO｜日文單字對戰">
<meta property="og:description" content="免下載、免註冊，開網頁就能用日文單字對戰！JLPT N5～N1 單字，答對就攻擊，先把對手打到 0 滴血就贏。">
<meta property="og:image" content="https://allen-liaotd.github.io/wordlessko-japanese/og-jp.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="詞窮必敗 Wordless KO 日文單字對戰：櫻花少女愛子對上火焰老爺，免下載、免註冊、開網頁直接對戰">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="詞窮必敗 Wordless KO｜日文單字對戰">
<meta name="twitter:description" content="免下載、免註冊，開網頁就能用日文單字對戰！JLPT N5～N1 單字，答對就攻擊，先把對手打到 0 滴血就贏。">
<meta name="twitter:image" content="https://allen-liaotd.github.io/wordlessko-japanese/og-jp.png">
<meta name="twitter:image:alt" content="詞窮必敗 Wordless KO 日文單字對戰：櫻花少女愛子對上火焰老爺，免下載、免註冊、開網頁直接對戰">
```

- `og-jp.png` 要和 `index.html` 一起上到 `main`，GitHub Pages 發布後圖片網址才存在。
- X、Threads 會快取舊預覽。上線後先用 Facebook「分享偵錯工具」（developers.facebook.com/tools/debug）按「再次抓取」；X 沒有手動清除工具，可在網址後加 `?v=2` 再貼。

## 2. 角色統計

1. Supabase → SQL Editor 執行 英文版 repo 的 `supabase-hero-stats.sql`（兩版共用，英文版執行過就不用再執行）。
2. `index.html` 最下面，`<script src="gacha.js"></script>` 前面（已貼上）：

```html
<script src="hero-stats.js"></script>
```

3. `index.html` 的 `function btEnd(r)` 開頭，把 `if(BT.over)return;BT.over=r;` 換成（已貼上）：

```js
if(BT.over)return;BT.over=r;if(!TESTQ&&!STAGE&&window.HX_HERO_STATS)HX_HERO_STATS.report(cloudSession?cloudClient:null,{roomId:BT.roomId,ai:!!(BT.bot&&BT.opp&&BT.opp.ai),hero:myH(),opp:oppH(),win:r==='win'});
```

4. 統計頁網址：`https://allen-liaotd.github.io/wordlessko-japanese/hero-stats.html`

資料存在 Supabase 的 `hero_matchup_stats`，到 Table Editor 就能看到，也能按 Export 下載 CSV 備份。

### 計算規則
- **真人**：每個房間只算一次，同時記雙方；中途離開、沒打完的不算。
- **含 AI**：加上隨機配對遇到的 AI。練習機器人不算，因為它固定是「單字機器人」，會讓每隻角色都變成克制它。
- **沒登入的玩家不計入**，避免有人匿名灌數據。
- 勝負由玩家的瀏覽器回報，只適合參考，不要拿來發獎勵。
- 統計從安裝那天開始累積。舊的對戰紀錄沒有存「自己用哪隻角色」，沒辦法回補。
- 門檻在 `hero-stats.js` 最上面：`MIN_GAMES`（10 場）、`MIN_PAIR`（同一對手 5 場）。
