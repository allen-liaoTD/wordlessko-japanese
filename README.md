# Wordless KO -Japanese（詞窮必敗・日文版）

JLPT N5～N1 單字資料庫，格式仿 Wordless KO -English 的 `data/words_*.json`。

| 檔案 | 等級 | 筆數 |
|---|---|---|
| data/words_n1.json | N1 | 3475 |
| data/words_n2.json | N2 | 1842 |
| data/words_n3.json | N3 | 1835 |
| data/words_n4.json | N4 | 612 |
| data/words_n5.json | N5 | 666 |

## 每筆欄位
- `id`：`漢字|假名`
- `w` 單字、`kana` 讀音、`lv` 等級（來自 JLPT_vocab_ALL.json，未改動）
- `pos` 詞性代號：W 外來語、N 名詞、V 動詞、Pv 複合動詞、Na な形容詞、I い形容詞、A 副詞、An 擬聲擬態語、P 片語、G 文法、D 疊語、K 敬語
- `zh` 中文、`ex` 例句、`exz` 例句翻譯（AI 生成，可修改）

`docs/duplicates.txt`：原檔中跨等級重複、只保留第一次出現的 75 筆。
