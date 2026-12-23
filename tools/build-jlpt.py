"""exam/src/jlpt/n1_01.txt → data/jlpt/n1/set_01.json（格式說明見 docs/jlpt-format.md）
用法：python3 tools/build-jlpt.py [n1_01 ...]（不給參數＝全部）"""
import json,random,re,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from jlpt_spec import *
R=pathlib.Path(__file__).resolve().parent.parent
def build(src):
    m=re.fullmatch(r'n([1-5])_(\d\d)',src.stem);lv='N'+m[1];st=int(m[2]);sid=f'n{m[1]}-s{m[2]}'
    global LV_SPACE;LV_SPACE=m[1] in '45'
    items,passages,err=[],[],[];sub=None;pas=None;dlg=[];dn=0;fresh=True
    for ln,l in enumerate(src.read_text('utf8').splitlines(),1):
        l=l.strip()
        if not l or l.startswith('//'):continue
        at=f'{src.name}:{ln}'
        if l[0]=='@':
            sub=l[1:].strip();pas=None;dlg=[];fresh=True
            if sub not in SUB:err.append(f'{at} 不認得的題型 {sub}')
            continue
        f=[t.strip() for t in l.split('|')];k=f[0];f=f[1:]
        if sub not in SUB:continue
        if k=='T':
            pas={'id':f'{sid}-p{len(passages)+1:02d}','subtype':sub,'text':'|'.join(f).replace('\\n','\n'),'zh':''};passages.append(pas);continue
        if k=='Z':
            if pas:pas['zh']='|'.join(f).replace('\\n','\n')
            else:err.append(at+' Z 前面沒有 T')
            continue
        if k in('N','M','F','M2','F2'):
            if len(f)!=2 or not all(f):err.append(at+' 台詞要有「日文|中文」兩欄');continue
            if fresh:dlg=[];fresh=False
            dlg.append({'speaker':k[0],**({'voice':2} if k[1:] else {}),'text':f[0],'zh':f[1]});continue
        if k not in('Q','S') or (k=='S')!=(sub=='sentence_order'):err.append(at+' 行首代號錯誤');continue
        if not all(x for i,x in enumerate(f) if k=='Q' or i not in(0,5)):err.append(at+' 有空白欄位');continue
        rnd=random.Random(f'{sid}-{len(items)+1}ja')
        it={'id':f'{sid}-{len(items)+1:03d}','level':lv,'set':st,'section':SUB[sub][0],'subtype':sub,'no':len(items)+1}
        if k=='S':
            if len(f)!=8:err.append(f'{at} S 要 8 欄，現在 {len(f)}');continue
            pre,fr,suf,zh,why=f[0],f[1:5],f[5],f[6],f[7];star=rnd.choice([2,2,2,1,3])
            o=fr[:];rnd.shuffle(o);ans=fr[star]
            q=pre+'　'+'　'.join('＿★＿' if i==star else '＿＿＿' for i in range(4))+'　'+suf
            it.update(q=q.strip(),options=o,answer=o.index(ans),zh=zh,explanation='正確順序：「'+pre+gap(pre,fr[0])+'／'.join(fr)+gap(fr[-1],suf)+suf+'」。'+why,order=[o.index(x) for x in fr] if len(set(o))==4 else [])
        else:
            n=3 if sub in THREE else 4
            if len(f)!=n+3:err.append(f'{at} {sub} 要 {n+3} 欄，現在 {len(f)}');continue
            q,o,zh,why=f[0],f[1:n+1],f[n+1],f[n+2];p=list(range(n));rnd.shuffle(p)
            if sub in('read_info','listen_task','listen_point') and all(re.search(r'^[\d０-９]',x) for x in o):p=sorted(range(n),key=lambda i:[int(z) for z in re.findall(r'\d+',o[i])])
            if all(re.match(r'^(?:[①-⑩]|【\s*[\dA-ZＡ-Ｚ]+\s*】|[A-HＡ-Ｈ](?![A-Za-z]))',x) for x in o):p=sorted(range(n),key=lambda i:o[i])  # 選項是編號就照順序
            it.update(q='' if q=='-' else q.replace('\\n','\n'),options=[o[i] for i in p],answer=p.index(0),zh=zh,explanation=why)
            if sub in THREE:
                z=[t.strip() for t in zh.split('／')]
                if len(z)!=3:err.append(at+' 中文要用／分成 3 個選項的翻譯')
                else:it['options_zh']=[z[i] for i in p]
        if SUB[sub][0]=='choukai':
            if not dlg:err.append(at+' 聽力題沒有台詞')
            it['dialogue']=dlg;it['spoken_options']=sub in SPOKEN;fresh=True
        elif pas:it['passage']=pas['id']
        elif sub=='text_grammar' or SUB[sub][0]=='dokkai':err.append(at+' 閱讀題沒有文章')
        items.append(it)
    if err:return err
    d=R/f'data/jlpt/n{m[1]}';d.mkdir(parents=True,exist_ok=True)
    (d/f'set_{m[2]}.json').write_text(json.dumps({'v':1,'id':sid,'level':lv,'set':st,'count':len(items),'passages':passages,'items':items},ensure_ascii=False,separators=(',',':')),'utf8')
    return []
def gap(a,b):
    # N5／N4 詞和詞之間有空格，接起來時補一格
    return ' ' if a and b and LV_SPACE and not re.search(r'[\s　、。？！「]$',a) and not re.match(r'[\s　、。？！」]',b) else ''
LV_SPACE=False
def index():
    out={'v':1,'subtypes':{k:{'section':a,'zh':b,'ja':c} for k,(a,b,c) in SUB.items()},'levels':{}}
    for l in SPEC:
        L=[]
        for p in sorted((R/f'data/jlpt/{l.lower()}').glob('set_*.json')):
            d=json.loads(p.read_text('utf8'));c={}
            for i in d['items']:c[i['subtype']]=c.get(i['subtype'],0)+1
            L.append({'id':d['id'],'set':d['set'],'file':f'data/jlpt/{l.lower()}/{p.name}','count':d['count'],'sub':c})
        out['levels'][l]=L
    (R/'data/jlpt/index.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),'utf8')
if __name__=='__main__':
    a=sys.argv[1:];S=sorted((R/'exam/src/jlpt').glob('n*_*.txt'));bad=0
    for s in S:
        if a and s.stem not in a:continue
        e=build(s);bad+=len(e);print(s.stem,'OK' if not e else '\n'.join(e))
    if not a:index()
    sys.exit(bool(bad))
