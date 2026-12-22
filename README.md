# Wordless KO -Japanese（詞窮必敗・日文版）

英文版 Wordless KO 的完整日文版：角色、對戰、商店、抽獎、成就、排行榜、介面都一樣，只換成 JLPT 單字。

- 網址（開啟 GitHub Pages 後）：https://allen-liaotd.github.io/wordlessko-japanese/
- 作者測試模式：網址後面加 `?stage=1`

## 單字資料（data/）
| 檔案 | 等級 | 筆數 |
|---|---|---|
| words_n5.json | N5 | 697 |
| words_n4.json | N4 | 649 |
| words_n3.json | N3 | 1779 |
| words_n2.json | N2 | 1834 |
| words_n1.json | N1 | 3471 |

每筆：`w` 單字、`kana` 讀音、`pc` 詞性代號、`pos` 畫面顯示的「讀音｜詞性」、`zh` 中文、`ex` 例句、`exz` 例句翻譯、`lv`（0＝N5 … 4＝N1）。
同一個寫法有兩種讀音時，比較難的那筆寫成「漢字（かな）」。跨等級重複的字保留比較簡單的等級（`docs/duplicates.txt`）。

## Supabase
和英文版共用同一個專案，但日文版有自己的資料表（`*_ja`），進度不會互相覆蓋。
第一次使用前，到 Supabase → SQL Editor 執行 `supabase-ja-setup.sql`（可重複執行）。

## 和英文版不同的地方
- 難度 = N5～N1；發音用日文語音，唸假名讀音。
- 本機存檔 key：`japub1`／`jatest`（和英文版分開）。
- 暫時沒有：歷屆試題、每日聽力閱讀（還沒有日文題庫）。
