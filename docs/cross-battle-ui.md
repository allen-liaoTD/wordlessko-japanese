# 英日跨服對戰畫面（cross-battle.js）

兩個 repo 的 `cross-battle.js` 是同一份檔案，要一起改。示範頁 `cross-battle-demo.html` 只放在英文版 repo，不連正式資料庫。

## 狀態
模組已完成，**還沒接進遊戲**：`index.html` 沒有改，玩家看不到。上線前要先執行 `claude/cross-leaderboard` 分支的 `supabase-leaderboard-cross.sql`，正式資料庫才有 `battle_room_enter_cross()`。

## 規則
- 每人 100 血。答對 10 傷害，連對每題多 2，最多多 6；對手剩 30 血以下時傷害 ×0.6。
- 答錯自己扣 5。藥水 3 瓶，每瓶補 15，間隔 3 秒。
- 跨服不使用角色技能：兩版的技能設定可能不同，先用同一套規則比較公平。
- 雙方同時倒下算平手；對戰中離開算輸；斷線超過 30 秒不算勝負。
- 數字都在 `cross-battle.js` 最上面的 `RULE`，兩版要一樣，不然兩邊血量會不同。

## 血條怎麼共用
雙方只交換累計數字：打出的傷害、答錯自傷、補血。兩邊用同一條 `hpOf()` 算血量，漏掉的訊息會由下一則補齊。倒下由本人宣告，對方回覆收到後才定勝負。題目不共用，只把正在答的單字顯示給對方看。

## 接進遊戲
1. `index.html` 載入 `hero-art.js` 的下一行加 `<script src="cross-battle.js"></script>`，`staging/index.html` 也要加對應的路徑替換。
2. 在主程式的 `{ }` 區塊裡加這段（日文版把 `lang` 改成 `'ja'`）：
```js
let XB=null;
function xbOpen(el){if(XB)XB.destroy();XB=HX_CROSS.mount(el,{lang:'en',stage:STAGE,heroes:HEROES,
  client:()=>cloudClient,loggedIn:()=>!!cloudSession,onLogin:()=>{welcomeAuthOpen=true;go('home')},
  me:()=>({n:nick(),h:heroOK(st.eq.h),lv:level(st.xp)}),
  levels:[['0-1','簡單'],['1-2','中等'],['2-4','困難']],
  question:k=>{const [a,b]=k.split('-').map(Number),L=all().filter(x=>{const d=lvOf(x);return x.zh&&d>=a&&d<=b}),x=L[Math.floor(Math.random()*L.length)];
    if(!x)return null;const q=makeQ(x,L);return q.opts.length===4?{...q,after:typeof jaKana==='function'?jaKana(x.w):''}:null},
  speak:w=>speak(w),onPractice:()=>{go('battle');btAiMatch()},
  onEnd:r=>{if(!TESTQ&&r.r!=='void')gain(r.r==='win'?15:5,'battle')}})}
```
3. 加一個畫面放 `<div id="xb"></div>`，畫完後呼叫 `xbOpen(document.getElementById('xb'))`；**離開畫面一定要呼叫 `XB.destroy()`**，才會關房。
4. 這個畫面開著時不要重畫它的容器，否則對戰會被清掉。

`onEnd` 會收到 `{r:'win'|'lose'|'draw'|'void', left, right, wrong, hp, foe:{n,h,lang}, roomId}`。

## 限制
傷害由玩家的瀏覽器計算，可能作假，所以不要用跨服勝負發大獎。
