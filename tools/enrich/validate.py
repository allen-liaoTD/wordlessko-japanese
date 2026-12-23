#!/usr/bin/env python3
"""驗證增強資料並輸出報告。用法：python3 tools/enrich/validate.py [報告.md]
1) data/words_*.json：和 BASE（加主題標籤之前的版本）逐筆比對，只允許 tags 後面多出主題標籤，
   以及 ja_fixes.json 記錄的殘缺條目清理（日文版）
2) exam/mock/ 模擬題（有這個資料夾才檢查）：語法、欄位、答案索引、重複、簡體字、亂碼
有任何錯誤時結束碼是 1。"""
import json,re,sys,pathlib,collections,difflib,subprocess
R=pathlib.Path(__file__).resolve().parents[2]
TOPICS=['海洋生物','動物','飲食','生活用品','交通旅遊','校園學習','職場工作','情緒與動作']
SIMP=set((R/'tools/enrich/simplified_chars.txt').read_text('utf8').strip())
BAD=re.compile(r'[\ufffd\ue000-\uf8ff\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\ufeff]|[ÃÂâ][\x80-\xbf€™œ]|锟斤拷')
BASE={'english':'f2f1a966112a48d344ae8e979f634296e2c77ea4','japanese':'908ebc727186996f64e0358212929d8701277e8e'}['japanese' if (R/'data/words_n1.json').exists() else 'english']
# 這次有意修改的原有檔案；其他原有檔案有變動就算錯誤
ALLOW=re.compile(r"(index\.html|data/words_\w+\.json|README\.md|admin\.html|staging/index\.html|bgm\.js|gacha\.(css|js)|data/gacha\.json|docs/data-workflow\.md|tools/sync-data\.mjs)$") # 後面幾個是整合時其他功能改的
err=[];warn=[];out=[]
def E(m):err.append(m)
def dup(p):
    k=[a for a,_ in p];
    if len(k)!=len(set(k)):raise ValueError('JSON 有重複的鍵')
    return dict(p)
def base(rel):
    g=subprocess.run(['git','show',f'{BASE}:{rel}'],cwd=R,capture_output=True)
    if g.returncode:sys.exit(f'讀不到基準版本 {BASE[:7]}:{rel}，請先 git fetch')
    return json.loads(g.stdout.decode('utf8'))
def load(p):
    try:return json.loads(p.read_bytes().decode('utf8'),object_pairs_hook=dup)
    except Exception as e:E(f'{p.name}：JSON 讀取失敗 {e}');return None
def text(s,at,zh):
    if BAD.search(s):E(f'{at}：亂碼或控制字元')
    if zh:
        x=sorted(set(s)&SIMP)
        if x:E(f'{at}：簡體字 {"".join(x)}')
# ---------- 1. 單字 ----------
FXF=R/'tools/enrich/ja_fixes.json';FX={(g['f'],g['old']['w']):g for g in (load(FXF) if FXF.exists() else [])};nfix=[0,0]
cnt=collections.Counter();per=[];tot=tag=0;multi=collections.Counter();oldsimp=[]
for f in sorted((R/'data').glob('words_*.json')):
    b=load(f)
    if not b:continue
    a=base('data/'+f.name);keep=[]
    for x in a['words']:
        g=FX.get((f.name,x['w']))
        if not g:keep.append(x);continue
        o=dict(g['old'],tags=[t for t in g['old']['tags'] if t not in TOPICS])
        if o!=x:E(f"{f.name} {x['w']}：清理紀錄和原檔不符")
        nfix[bool(g['new'])]+=1
        if g['new']:keep.append(dict(g['new'],tags=o['tags']))
    a={**a,'words':keep,'count':len(keep)}
    if {k:v for k,v in a.items() if k!='words'}!={k:v for k,v in b.items() if k!='words'}:E(f.name+'：檔頭被改動')
    if len(a['words'])!=len(b['words']) or b['count']!=len(b['words']):E(f.name+'：字數不符')
    c=collections.Counter();n=0
    for i,(x,y) in enumerate(zip(a['words'],b['words'])):
        at=f"{f.name}#{i} {x['w']}"
        if list(x)!=list(y) or any(x[k]!=y[k] for k in x if k!='tags'):E(at+'：tags 以外的欄位被改動')
        o,t=x['tags'],y['tags'];add=t[len(o):]
        if t[:len(o)]!=o:E(at+'：原有標籤被刪除或改順序')
        if any(s not in TOPICS for s in add) or len(set(t))!=len(t):E(at+'：新增標籤不合法或重複')
        c.update(add);n+=bool(add);multi[len(add)]+=1
        if set(x['zh']+x['exz'])&SIMP:oldsimp.append(x['w'])
        if BAD.search(json.dumps(x,ensure_ascii=False)):warn.append(at+'：原檔就有異常字元')
    per.append((f.name,len(b['words']),n,c));cnt.update(c);tot+=len(b['words']);tag+=n
out+=['## 1. 單字主題標籤','',f'總字數 {tot}，有主題的字 {tag}（{tag/tot:.1%}），其餘是抽象字或功能字，不硬貼標籤。',f'一個字可以有多個主題：1 個 {multi[1]} 字、2 個 {multi[2]} 字、3 個以上 {sum(v for k,v in multi.items() if k>2)} 字。','','| 主題 | 合計 | '+' | '.join(p[0][6:-5] for p in per)+' |','|---|---|'+'---|'*len(per)]
out+=[f'| {t} | **{cnt[t]}** | '+' | '.join(str(p[3][t]) for p in per)+' |' for t in TOPICS]
out+=['| 有主題的字／總字數 | '+f'**{tag}/{tot}** | '+' | '.join(f'{p[2]}/{p[1]}' for p in per)+' |','']
# ---------- 2. 模擬題 ----------
M=R/'exam/mock'
if M.is_dir():
    past=load(R/'exam/data.json');pid={i['id'] for i in past['items']}|{p['id'] for p in past['papers']}|{p['id'] for p in past['pas']}
    norm=lambda s:re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
    stems={};allq=[];ids=set();lens=[0,0];rows=[]
    NEED={'id':str,'ex':str,'y':int,'sec':str,'n':int,'q':str,'o':list,'a':int,'pp':str,'zh':str,'why':str}
    for key,ex in (('tongce','統測'),('xuece','學測'),('toeic','多益')):
        d=load(M/f'{key}.json')
        if not d:continue
        P={p['id']:p for p in d['papers']};S={p['id']:p for p in d['pas']};used=collections.Counter();by=collections.defaultdict(list)
        if len(P)!=10:E(f'{ex}：應該有 10 回，現在 {len(P)} 回')
        # 原始檔裡「正確答案寫第一個」，依序重新讀一次，和成品的答案索引核對
        src=[]
        for l in (M/f'src/{key}.txt').read_text('utf8').splitlines():
            f=[t.replace('\\n','\n').strip() for t in l.split('|')]
            if f[0] in ('V','G','D','R'):src.append(f[2])
            elif f[0] in ('c','t'):src.append(f[1])
        if len(src)!=len(d['items']):E(ex+'：題數和原始檔不同')
        for it,ans in zip(d['items'],src):
            at=it.get('id','?')
            bad=[k for k,t in NEED.items() if type(it.get(k)) is not t or it[k] in ('',[])]
            if bad:E(f'{at}：欄位缺少或型別錯誤 {bad}');continue
            if it['id'] in ids or it['id'] in pid:E(at+'：id 重複')
            ids.add(it['id'])
            if it['ex']!=ex or it['pp'] not in P or P[it['pp']]['y']!=it['y']:E(at+'：回數或考試別不符')
            if it['sec'] not in ('vocab','dialog','cloze','struct','reading'):E(at+'：未知題型')
            if len(it['o'])!=4 or len({norm(o) for o in it['o']})!=4 or not all(isinstance(o,str) and o.strip() for o in it['o']):E(at+'：選項不是 4 個不同的字串')
            if not 0<=it['a']<len(it['o']):E(at+'：答案索引超出範圍')
            elif it['o'][it['a']]!=ans:E(f"{at}：答案索引指到「{it['o'][it['a']]}」，原始檔是「{ans}」")
            for o in [it['q']]+it['o']:text(o,at,True)
            for k in ('zh','why'):
                text(it[k],at,True)
                if not re.search('[一-鿿]',it[k]):E(f'{at}：{k} 沒有中文')
            for o in it['o']:
                if re.search('[一-鿿]',o):E(at+'：選項混入中文')
            if it['sec'] in ('cloze','struct'):
                p=S.get(it.get('p'));
                if not p or p['text'].count(f"【{it['n']}】")!=1:E(at+'：文章裡找不到對應空格')
            elif it['sec']=='reading':
                if it.get('p') not in S:E(at+'：找不到文章')
            elif it['sec'] in ('vocab','dialog'):
                if it['q'].count('______')!=1:E(at+'：空格數不是 1')
            if it.get('p'):
                used[it['p']]+=1
                if not it['p'].startswith(it['pp']+'-') or S.get(it['p'],{}).get('sec')!=it['sec']:E(at+'：文章對應錯誤')
            if it['sec'] in ('vocab','dialog','reading'):
                k=norm(it['q'])
                if it['sec']=='reading':k=it['p']+k
                if k in stems:E(f'{at}：題目和 {stems[k]} 重複')
                stems[k]=at
                if it['sec']!='reading':allq.append((at,norm(it['q'])))
            if 0<=it['a']<len(it['o']):lens[0]+=len(it['o'][it['a']])>max(len(o) for i,o in enumerate(it['o']) if i!=it['a']);lens[1]+=1
            by[it['pp']].append(it)
        for p in d['pas']:
            text(p['text'],p['id'],True);text(p['zh'],p['id'],True)
            if not used[p['id']]:E(p['id']+'：文章沒有題目')
            if len(re.findall('【',p['text']))!=(used[p['id']] if p['sec']!='reading' else 0):E(p['id']+'：空格數和題數不符')
            allq.append((p['id'],norm(p['text'])))
        for p in d['papers']:
            if [i['n'] for i in by[p['id']]]!=list(range(1,p['n']+1)):E(p['id']+'：題號不連續')
            s=collections.Counter(i['sec'] for i in by[p['id']])
            if not {'vocab','cloze','reading'}<=set(s):E(p['id']+'：缺少字彙、克漏字或閱讀')
        s=collections.Counter(i['sec'] for i in d['items'])
        rows.append((ex,len(P),len(d['items']),s,len(S),collections.Counter('ABCD'[i['a']] for i in d['items'] if i.get('a') in range(4))))
    # 相似度：彼此之間、和歷屆試題之間
    old=[(i['id'],norm(i['q'])) for i in past['items'] if i['sec'] in('vocab','dialog')]+[(p['id'],norm(p['text'])) for p in past['pas']]
    mx=(0,'','')
    for i,(a,x) in enumerate(allq):
        for b,z in allq[i+1:]+old:
            if min(len(x),len(z))<.5*max(len(x),len(z)):continue
            m=difflib.SequenceMatcher(None,x.split(),z.split(),autojunk=False)
            if m.real_quick_ratio()<=mx[0] or m.quick_ratio()<=mx[0]:continue
            r=m.ratio()
            if r>mx[0]:mx=(r,a,b)
            if r>.75:E(f'{a} 和 {b} 太相似（{r:.2f}）')
    out+=['## 2. 模擬試題庫','','| 考試 | 回數 | 題數 | 字彙／文法 | 對話 | 克漏字 | 篇章結構 | 閱讀 | 文章 | 正解位置 A/B/C/D |','|---|---|---|---|---|---|---|---|---|---|']
    out+=[f"| {e} | {a} | {n} | {s['vocab']} | {s['dialog']} | {s['cloze']} | {s['struct']} | {s['reading']} | {pn} | {'/'.join(str(c[x]) for x in 'ABCD')} |" for e,a,n,s,pn,c in rows]
    out+=['',f'- 合計 {sum(r[2] for r in rows)} 題，每題都有繁體中文翻譯和詳解，每篇文章都有全文翻譯。',f'- 和歷屆試題（{len(past["items"])} 題）、彼此之間比對，最高相似度 {mx[0]:.2f}（{mx[1]} 和 {mx[2]}），門檻 0.75。',f'- 正確答案剛好是最長選項的比例：{lens[0]/lens[1]:.0%}（隨機約 25%）。','']
# ---------- 3. 原檔沒動 ----------
g=subprocess.run(['git','diff','--name-status',BASE,'--'],cwd=R,capture_output=True,text=True)
ch0=[l for l in g.stdout.splitlines() if not l.startswith('A')];ch=[l for l in ch0 if not(l[0]=='M' and ALLOW.match(l[2:]))]
if g.returncode:warn.append('無法和基準版本比對')
elif ch:E('改動或刪除了不該動的檔案：'+'、'.join(ch))
out+=['## 3. 檢查結果','',f'- 有修改的原有檔案：{"、".join(l[2:] for l in ch0) or "無"}；其他原有檔案（含 exam/data.json）和基準版本 {BASE[:7]} 相同：{"否" if ch else "是"}',f'- 錯誤：{len(err)}',*['  - '+e for e in err[:50]],f'- 提醒：{len(warn)}',*['  - '+w for w in warn[:20]]]
if FX:out.append(f'- 殘缺條目清理：清除 {nfix[0]} 筆、修正 {nfix[1]} 筆，和 ja_fixes.json 逐筆核對，其餘單字除了主題標籤都沒有變')
if oldsimp:out.append(f'- 原檔中文欄位疑似有簡體字或日文漢字的字（本次沒有改）：{len(oldsimp)} 個，例如 {"、".join(oldsimp[:12])}')
out+=['','**結果：'+('❌ 未通過' if err else '✅ 全部通過')+'**']
rep='# 驗證報告\n\n由 `python3 tools/enrich/validate.py` 自動產生。\n\n'+'\n'.join(out)+'\n'
print(rep)
if len(sys.argv)>1:pathlib.Path(sys.argv[1]).write_text(rep,'utf8')
sys.exit(bool(err))
