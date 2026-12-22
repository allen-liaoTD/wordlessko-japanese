"""exam/src/n1..n5.txt → exam/data.json。用法：python3 tools/build-exam.py
題目一行：題型|題目|正確答案|錯1|錯2|錯3|中文翻譯|詳解（題型 K=漢字讀音 V=語彙 G=文法 R=閱讀；P| 開頭是短文）
正確答案永遠寫第一個，選項順序由這支程式固定打散。"""
import json,random,re,sys,collections,pathlib
R=pathlib.Path(__file__).resolve().parent.parent
SEC={'K':'moji','V':'goi','G':'bunpo','R':'read'}
papers,items,pas,err=[],[],[],[]
kana={}
for n in range(1,6):
    for x in json.loads((R/f'data/words_n{n}.json').read_text('utf8'))['words']:kana.setdefault(re.sub('（.*','',x['w']),set()).add(x.get('kana') or x['w'])
seen={}
for n in (5,4,3,2,1):
    lv=f'N{n}';y=0;pid=None;q=0
    for ln,l in enumerate((R/f'exam/src/n{n}.txt').read_text('utf8').splitlines(),1):
        l=l.strip()
        if not l:continue
        at=f'n{n}.txt:{ln}'
        if l[0]=='#':
            y+=1;pid=None;q=0;assert l=='#%d'%y,at;papers.append({'id':f'n{n}-{y:02d}','ex':lv,'y':y,'n':0});continue
        pp=papers[-1]
        if l.startswith('P|'):
            pid=pp['id']+'-p1';pas.append({'id':pid,'sec':'read','text':l[2:].strip()});continue
        f=[t.strip() for t in l.split('|')]
        if len(f)!=8 or f[0] not in SEC or not all(f):err.append(at+' 欄位錯誤');continue
        o=f[2:6]
        if n<=3 or f[0]=='G':o=[re.sub(r'\s','',t) for t in o]
        if len(set(o))!=4:err.append(at+' 選項重複')
        if f[0] in 'KV' and f[0]=='K' and len(re.findall(r'\[',f[1]))!=1:err.append(at+' 底線')
        if f[0]=='G' and '（　' not in f[1] and '。' not in f[1]:err.append(at+' 沒有空格')
        if f[1] in seen and f[0]!='R':err.append(at+' 題目重複 '+seen[f[1]])
        seen[f[1]]=at
        if f[0]=='K':
            w=re.search(r'\[(.+?)\]',f[1])[1].replace(' ','')
            if w in kana and o[0] not in kana[w]:print('讀音和單字庫不同',at,w,o[0],kana[w])
        q+=1;i=f"{pp['id']}-{q:02d}";ans=o[0];random.Random(i+'ja').shuffle(o)
        it={'id':i,'ex':lv,'y':y,'sec':SEC[f[0]],'n':q,'q':f[1],'o':o,'a':o.index(ans),'pp':pp['id'],'zh':f[6],'why':f[7]}
        if f[0]=='R':it['p']=pid;assert pid,at
        items.append(it);pp['n']=q
    assert y==10,(lv,y)
for p in papers:
    if p['n']!=15:err.append(p['id']+' 題數 %d'%p['n'])
print(len(papers),'回',len(items),'題',len(pas),'篇；答案分布',sorted(collections.Counter(i['a'] for i in items).items()))
if err:print('\n'.join(err));sys.exit(1)
(R/'exam/data.json').write_text(json.dumps({'v':1,'papers':papers,'items':items,'pas':pas},ensure_ascii=False,separators=(',',':')),'utf8')
