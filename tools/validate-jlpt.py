"""檢查 data/jlpt 所有試卷。用法：python3 tools/validate-jlpt.py [n1 | n1_01 ...]
檢查：JSON 語法、必填欄位、答案索引、選項重複、題數是否符合規格、跨回重複題、簡體字／亂碼、台詞格式、答案位置分布。"""
import json,re,sys,pathlib,collections,difflib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from jlpt_spec import *
R=pathlib.Path(__file__).resolve().parent.parent
args=[a.lower() for a in sys.argv[1:]]
E=[];W=[];stat=collections.defaultdict(collections.Counter);done={};ans=collections.Counter()
def enc(c,cs):
    try:c.encode(cs);return True
    except UnicodeEncodeError:return False
OKX=set('★／～〜—―－…‥・♪①②③④⑤⑥⑦⑧⑨⑩℃￥¥–•＿■□●○◎△▲▼※→←＊')
FULLJP='國學會氣賣讀寫變體點圖應對歸轉發來萬樂櫻澤廣藝醫營擔觀關戰擇驗險齒澀劑單嚴覺鐵壓圍榮假價樣稱總續繼縣聲號當爲與舉'
SIMP='们这说为时没过还让进远运选边达迁讯认识语调谢请读谁课谈论议设许访证评词试话详误诉该资质贵费贺财败货购贸贤账赢赶问间闻闭闲阅阔队阳阴际陆险随难题颜顾预领频验骑马鸟鸡鱼鲜龙门东车轻载输辆边红纪约级纸线练组细织终结绍经给绝统继续维缘缩网罗置义习书买乱产亲亿仅从仓众优伤伟传伦侧债儿兑内兴养冲决净减凤击则刚创别剧办务动劳势华协单卖卢卫却厂厅历压厌县叁双变叹听启吴员响哑唤团园围图圆圣场坏块坚坛垄垫处备复够头夺奋奖妇妈娱孙宁实宠审宪宽宾寻导将尔尘尝层属岁岂岗岛币帅师帐带帮库应废开异弃张弹强归当录彻径忆忧怀态怜总恋恳恶恼悬惊惧惨惯愤愿懒战户执扩扫扬扰抚抛抢护报担拟拥择挂挡挤挥损换据掷摆摇摄撑敌数斋斗斩断无旧显晋晒晓暂术机杀杂权条杨极构枪柜标栏树样桥梦检楼欢欧残毁毕气汇汉汤沟泪泽洁测济浓涛润涨渐渔湾湿满滚滞滥灭灯灵灾炉点炼烂烛烟烦烧热爱爷牵牺状犹狈独狭狮猎猫献环现电画畅疗疯痒盏监盖盘着矿码砖础确碍礼祸离种积称税稳穷窃竞笔笼筑签简类粮紧纠纯纲纳纵纷'
SIMPONLY={c for c in SIMP if not enc(c,'cp950')}
def zhchk(t,at):
    if not t or not str(t).strip():E.append(at+' 中文欄空白');return
    s=t
    for _ in range(3):s=re.sub(r'「[^「」]*」|『[^『』]*』|（[ぁ-んァ-ヶー・／、～〜\s]+）','',s)
    b=[c for c in s if not enc(c,'cp950') and c not in OKX and not re.match(r'[ぁ-ゖァ-ヺー]',c)]
    if b:E.append(f'{at} 中文欄有簡體或日文漢字（日文請放在「」裡）：{"".join(dict.fromkeys(b))}｜{t[:40]}')
    if re.search(r'里面|后来|以后|之后|然后|最后|公里面|头发|什么',s):E.append(at+' 簡體用詞：'+t[:40])
def jachk(t,at):
    b=[c for c in t if not enc(c,'cp932') and c not in OKX]
    k=[c for c in t if c in FULLJP and not enc(c,'cp932') or c in '國學會氣賣讀寫變體圖應對歸轉發來萬樂櫻澤廣藝醫營擔觀關戰擇驗險齒單嚴覺鐵壓圍榮價樣稱總續繼縣聲號當爲與舉']
    if b or k:E.append(f'{at} 日文欄有非日文用字：{"".join(dict.fromkeys(b+k))}｜{t[:40]}')
def garb(t,at):
    if re.search(r'�|\?\?\?|TODO|undefined|\bnull\b|[\x00-\x08]|[А-яЀ-ӿ가-힣]',t):E.append(at+' 亂碼或殘留文字：'+t[:40])
norm=lambda t:re.sub(r'[\s　「」。、？！（）]','',t)
seen={};stem=collections.defaultdict(list);target={};ptx={}
for lv in SPEC:
    if args and not any(a[:2]==lv.lower() for a in args):continue
    for p in sorted((R/f'data/jlpt/{lv.lower()}').glob('set_*.json')):
        nm=f'{lv.lower()}_{p.stem[-2:]}'
        try:d=json.loads(p.read_text('utf8'))
        except Exception as x:E.append(f'{nm} JSON 語法錯誤 {x}');continue
        show=not args or lv.lower() in args or nm in args
        n0=len(E);P={x['id']:x for x in d['passages']};used=set();c=collections.Counter()
        for x in d['passages']:
            jachk(x['text'],x['id']);zhchk(x['zh'],x['id']+' 文章翻譯');garb(x['text']+x['zh'],x['id'])
            k=norm(x['text'])
            for o,t in ptx.items():
                if k==t or (len(k)>60 and k[:60]==t[:60]):E.append(f"{x['id']} 文章和 {o} 重複")
            ptx[x['id']]=k
        for i in d['items']:
            at=f"{i.get('id','?')}[{i.get('subtype')}]";sb=i.get('subtype');c[sb]+=1
            for k in('id','level','set','section','subtype','no','q','options','answer','zh','explanation'):
                if k not in i:E.append(at+' 缺欄位 '+k)
            if any(k not in i for k in('options','answer','q')) or sb not in SUB:continue
            o=i['options'];n=3 if sb in THREE else 4
            if len(o)!=n:E.append(at+f' 選項數 {len(o)}≠{n}')
            if len({norm(x) for x in o})!=len(o):E.append(at+' 選項重複')
            if not isinstance(i['answer'],int) or not 0<=i['answer']<len(o):E.append(at+' 答案索引無效');continue
            ans[(lv,i['answer'],n)]+=1
            for t in [i['q'],*o]:jachk(t,at);garb(t,at)
            zhchk(i['zh'],at+' zh');zhchk(i['explanation'],at+' 詳解');garb(i['zh']+i['explanation'],at)
            if len(i['explanation'])<10:E.append(at+' 詳解太短')
            if re.search(r'選項\s*[1-4１-４A-DＡ-Ｄ一二三四]|第[一二三四1-4]個選項|[（(][A-D1-4][）)]',i['explanation']):E.append(at+' 詳解提到選項位置（順序會打散）')
            if not i['q'] and sb not in('listen_quick',):E.append(at+' 題目空白')
            if sb in('kanji_read','kanji_write','paraphrase') and sb!='paraphrase' and len(re.findall(r'\[[^\]]+\]',i['q']))!=1:E.append(at+' 要剛好一個 [底線]')
            if sb=='paraphrase' and not re.search(r'\[[^\]]+\]',i['q']) and lv!='N5':E.append(at+' 近義替換要有 [底線]')
            if sb in('grammar_form','context','word_form') and '（' not in i['q']:E.append(at+' 沒有空格（　　）')
            if sb=='kanji_read':
                if any(re.search('[一-龯]',x) for x in o):E.append(at+' 讀法選項不能有漢字')
            if sb=='text_grammar' or SUB[sb][0]=='dokkai':
                if i.get('passage') not in P:E.append(at+' 找不到文章');continue
                used.add(i['passage'])
                if sb=='text_grammar' and i['q'] not in P[i['passage']]['text']:E.append(at+' 文章裡沒有 '+i['q'])
            key=norm(i['q'])+'#'+'|'.join(sorted(norm(x) for x in o))
            if SUB[sb][0]=='choukai':
                D=i.get('dialogue') or []
                if not D:E.append(at+' 沒有 dialogue')
                for g in D:
                    if g.get('speaker') not in('M','F','N') or not g.get('text'):E.append(at+' dialogue 格式錯誤');continue
                    jachk(g['text'],at);zhchk(g.get('zh'),at+' 台詞翻譯');garb(g['text'],at)
                if sb in('listen_task','listen_point') and len(D)<4:E.append(at+' 對話太短')
                if sb in('listen_gist','listen_integrated') and sum(len(g['text']) for g in D)<(90 if lv=='N3' else 130):E.append(at+' 內容太短')
                key+='#'+norm(''.join(g['text'] for g in D))
            elif 'passage' in i:key+='#'+i['passage']
            if key in seen:E.append(f'{at} 和 {seen[key]} 重複')
            seen[key]=at
            if sb in('grammar_form','context','kanji_read','kanji_write','word_form','paraphrase','sentence_order'):stem[lv].append((norm(i['q']),at))
            t=None
            if sb in('kanji_read','kanji_write','paraphrase'):
                m=re.search(r'\[([^\]]+)\]',i['q']);t=m and m[1]
            elif sb in('usage',):t=i['q']
            elif sb in('context','word_form'):t=o[i['answer']]
            if t:
                k=(lv,sb,norm(t))
                if k in target:E.append(f'{at} 考點「{t}」和 {target[k]} 重複')
                target[k]=at
        for x in P:
            if x not in used:E.append(x+' 文章沒有題目')
        if d.get('count')!=len(d['items']):E.append(nm+' count 不符')
        for k,v in SPEC[lv].items():
            if c[k]!=v:E.append(f'{nm} {k} 題數 {c[k]}，規格 {v}')
        for k in c:
            if k not in SPEC[lv]:E.append(f'{nm} 多了題型 {k}')
        if not show:del E[n0:];continue
        stat[lv].update(c);done.setdefault(lv,[]).append((d['set'],len(d['items'])))
for lv,L in stem.items():
    for a in range(len(L)):
        for b in range(a):
            x,y=L[a][0],L[b][0]
            if len(x)>9 and abs(len(x)-len(y))<6 and difflib.SequenceMatcher(None,x,y).quick_ratio()>.86 and difflib.SequenceMatcher(None,x,y).ratio()>.86:E.append(f'{L[a][1]} 題幹和 {L[b][1]} 太像：{x[:30]}')
tot=0
for lv in SPEC:
    if lv not in stat:continue
    n=sum(stat[lv].values());tot+=n
    print(f'\n■ {lv}：{len(done[lv])} 回，共 {n} 題（'+'、'.join(f'第{a}回 {b}' for a,b in done[lv])+'）')
    for sec,nm in(('moji_goi','文字語彙'),('bunpo','文法'),('dokkai','讀解'),('choukai','聽解')):
        s=[(SUB[k][1],v) for k,v in stat[lv].items() if SUB.get(k,('',))[0]==sec];print(f'  {nm} {sum(v for _,v in s)}：'+'、'.join(f'{a} {b}' for a,b in s))
    print('  答案位置（四選一）',[ans[(lv,i,4)] for i in range(4)],'（三選一）',[ans[(lv,i,3)] for i in range(3)])
print(f'\n總題數 {tot}；錯誤 {len(E)}')
for e in E[:80]:print('✗',e)
if len(E)>80:print('…還有',len(E)-80)
sys.exit(bool(E))
