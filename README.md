# Wordless KO -Japanese（詞窮必敗・日文版）

英文版 Wordless KO 的完整日文版：角色、對戰、商店、抽獎、成就、排行榜、介面都一樣，只換成 JLPT 單字。

- 網址（開啟 GitHub Pages 後）：https://allen-liaotd.github.io/wordlessko-japanese/
- 作者測試模式：網址後面加 `?stage=1`

## 單字資料（data/）
| 檔案 | 等級 | 筆數 |
|---|---|---|
| words_n5.json | N5 | 697 |
| words_n4.json | N4 | 649 |
| words_n3.json | N3 | 1772 |
| words_n2.json | N2 | 1822 |
| words_n1.json | N1 | 3464 |

每筆：`w` 單字、`kana` 讀音、`pc` 詞性代號、`pos` 畫面顯示的「讀音｜詞性」、`zh` 中文、`ex` 例句、`exz` 例句翻譯、`lv`（0＝N5 … 4＝N1）。
同一個寫法有兩種讀音時，比較難的那筆寫成「漢字（かな）」。跨等級重複的字保留比較簡單的等級（`docs/duplicates.txt`）。

## 角色台詞與音效（data/hero-voices.json）
13 隻角色的台詞、Web Speech 音高／語速、技能音效參數。試聽開 `hero-voices-preview.html`；改完用 `python3 tools/check-hero-voices.py` 檢查。遊戲由 `hero-voice-player.js` 載入；`study` 是學習夥伴的陪練台詞；欄位說明寫在檔案的 `format`。

## Supabase
和英文版共用同一個專案，但日文版有自己的資料表（`*_ja`），進度不會互相覆蓋。
第一次使用前，到 Supabase → SQL Editor 執行 `supabase-ja-setup.sql`（可重複執行）；好友每日送禮要再執行 `supabase-ja-friend-gifts.sql`。

## 和英文版不同的地方
- 難度 = N5～N1；發音用日文語音，唸假名讀音。
- 本機存檔 key：`japub1`／`jatest`（和英文版分開）。
- 對戰、測驗關卡、錯題本作答時只顯示假名，作答後才顯示「漢字（假名）」。準備頁和難度設定有「顯示漢字」開關（預設關閉）。
- 同一題的 4 個選項、同一回關卡、同一場對戰，不會出現讀音相同的字（片假名和平假名視為同音）。
- 沒登入也能和真人對戰（`guest-battle.js`）：18 秒沒有真人就換電腦，成績只存這台裝置，不寫雲端排行和角色勝率。設定方式見 `docs/merge-guide.md`。
- 對戰答對後停 0.5 秒、答錯停 1 秒就換下一題（和英文版一致）。
- 試題專區改成原創模擬題（見下）；暫時沒有每日聽力閱讀。

## 試題專區（exam/）
N5～N1 各 10 回、每回 15 題，共 750 題，每題有中文翻譯和詳解。題目是參考日檢題型的原創模擬題，不是官方考古題。
- 改題目：編輯 `exam/src/n1.txt`～`n5.txt`（正確答案寫第一個），再執行 `python3 tools/build-exam.py` 產生 `exam/data.json`。

## 完整模擬卷（data/jlpt/）
- N5～N1 各 10 回、共 5,010 題，題數比照正式日檢（規格在 `tools/jlpt_spec.py`），每題有 `subtype`、中文翻譯、詳解；聽解題有 `dialogue`（M 男／F 女／N 旁白）。都是原創題，不是官方考古題。
- 題庫一回一個檔：`data/jlpt/n1/set_01.json`；目錄是 `data/jlpt/index.json`。網頁做到哪一回才下載哪一回。
- 改題目：編輯 `exam/src/jlpt/n1_01.txt`（格式見 `docs/jlpt-format.md`），執行 `python3 tools/build-jlpt.py`，再執行 `python3 tools/validate-jlpt.py`，錯誤要是 0。
- 畫面和聽力播放器在 `jlpt.js`，由 `index.html` 接上。聽力用瀏覽器的日文語音，沒有音檔。

## 單字問題回報（word-report.js）
- 玩家按紅色三角形回報，只有自己不會再抽到這個字（存在 `st.rpSkip`，單字本可以恢復）；其他玩家不受影響。
- 回報寫進 Supabase `word_reports`，作者在 `admin.html` →「修改單字」按「修改並結案」「全服下架」或「不處理，結案」。
- 上線前要在 Supabase SQL Editor 執行 `supabase-word-reports.sql`（英、日共用，整個專案執行一次就好）。還沒執行時玩家仍可略過單字，回報會先排隊在手機裡。
- 畫面預覽：`word-report-preview.html`（示範資料，不連雲端）。

## 主線闖關（地城）
- `kana.js`、`kana.css`：「測驗關卡」的「あ 假名」分頁（關卡：唸→寫→考、假名圖表、發音規則、自由練習）。紀錄在遊戲存檔 `st.kana`，跟著帳號同步；關卡順序不要改（編號寫進存檔）。
- `kana-strokes.js`：46 個平假名的筆順，資料來自 [KanjiVG](https://kanjivg.tagaini.net)（Ulrich Apel，CC BY-SA 3.0），此檔沿用同一個授權。
- `dungeon.js`：關卡切片、小怪與黑化 Boss、星數、祝福、獎勵、地圖與結算畫面；`dungeon.css`：樣式；`data/dungeon.json`：難度與獎勵設定。
- 存檔在 `st.dg`（跟著原本的 localStorage／雲端存檔走），不需要 SQL。
- 字庫新增單字時只會接在各區最後面，舊關卡的單字不變；不要更改 `dungeon.json` 的 `seed` 與各區 `base`。
