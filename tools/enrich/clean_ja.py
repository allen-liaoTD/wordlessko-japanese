#!/usr/bin/env python3
"""掃描並清理日文單字的殘缺條目（斷行、空例句、把註解當讀音、缺字尾）。
用法：python3 tools/enrich/clean_ja.py scan           只掃描，列出殘缺條目（有殘缺時結束碼 1）
      python3 tools/enrich/clean_ja.py fix [報告.md]   依下面的 FIX 表修正 data/words_n*.json，再掃描一次並寫報告
修正都是人工判斷後寫進 FIX，程式不會自己猜。套用紀錄存在 ja_fixes.json，validate.py 用它核對「除了這些以外都沒動」。"""
import json,pathlib,re,sys
R=pathlib.Path(__file__).resolve().parents[2];LOG=R/'tools/enrich/ja_fixes.json'
HIRA='ぁ-ん'
def scan_word(x):
    w,k,b=x['w'],x['kana'],re.sub(r'（.*$','',x['w']);ty=x['pos'].split('｜')[-1];o=[]
    if re.search(r'[^ぁ-んァ-ヶー・ ]',k):o.append('讀音混入註解或亂碼')
    if re.search(r'[=＝]|（（|^[^（]*）',w):o.append('寫法有殘留符號')
    if re.match(r'[ぁぃぅぇぉっゃゅょァィゥェォッャュョンー]',w):o.append('從字的中間開始')
    if x['ex'] in('—','-','') or x['exz'] in('—','-',''):o.append('沒有例句')
    if re.search(r'斷行|殘片|原檔詞條|意義不明',x['zh']):o.append('中文欄是殘缺註記')
    t=re.search(f'[{HIRA}]+$',b)
    if re.search('[一-龯々]',b):
        if t and not k.endswith(t[0]):o.append('寫法和讀音的字尾對不上')
        if not t and ty in('動詞','複合動詞','い形容詞'):o.append('動詞／形容詞少了字尾')
        if len(b)>1 and b.endswith('的') and not k.endswith('てき'):o.append('讀音少了字尾')
    elif b!=k and (b.startswith(k) or k.startswith(b)) and x['pos'].split('｜')[-1]=='外來語' and x['zh'].find('公')<0 and not b.startswith('コンピュ'):o.append('讀音或寫法被截斷')
    if len(b)>2 and b.endswith('っ'):o.append('寫法被截斷')
    return o
D=None                                   # D = 刪除
def S(w=None,kana=None,**k):return dict(k,w=w,kana=kana)
P=lambda w,zh,ex,exz:S(w,w,zh=zh,ex=ex,exz=exz)
FIX={
 'n4':{'堅':S('堅い'),'硬':S('硬い',zh='硬的；生硬的')},
 'n3':{'賛成':S(kana='さんせい'),'しまった':S(kana='しまった'),'うん（（感））':D,'お目に掛':S('お目に掛かる'),
  'ジェット':S('ジェット機'),'したがっ':S('したがって'),'しまい':S(kana='しまい'),'しまう':S(kana='しまう'),'素晴らし':S('素晴らしい'),
  'すみませ':S('すみません','すみません'),'それ（（接。感））':D,'硬い':D,'立ち上が':S('立ち上がる'),
  'できる（（可能。出現。）':D,'発生）':D,'出来るだ':S('出来るだけ'),'どう（（接。副））':D,
  '通り過ぎ':S('通り過ぎる'),'取り上げ':S('取り上げる'),'とん':S(kana='とん'),'ね':S(kana='ね'),'ノー':S(kana='ノー'),'はあ':S(kana='はあ'),
  'はい（（感））':D,'ふと':S(kana='ふと'),'持ち上げ':S('持ち上げる'),'よろしく':S(kana='よろしく')},
 'n2':{'しいんと':S(kana='しいんと'),'待ち合わせ':S('待ち合わせる'),'アイデア':S(kana='アイデア'),'ミリ':S(kana='ミリ'),'アイ':D,'アイデア（アイデア）':D,'堅い':D,
  'あひら':D,'佚':D,'ゃい':D,'い':D,'す':D,'ン':D,'た':D,'き':D,'ぺん':D,
  'いっていらっし':P('いっていらっしゃい','慢走；路上小心（較有禮貌）','いっていらっしゃい、気をつけてね。','慢走，路上小心喔。'),
  'いってらっしゃ':P('いってらっしゃい','慢走；路上小心','「行ってきます。」「いってらっしゃい。」','「我出門了。」「慢走。」'),
  'いってまいりま':P('いってまいります','我出門了（較有禮貌）','では、いってまいります。','那麼，我出門了。'),
  'オートメーショ':P('オートメーション','自動化','工場のオートメーションが進んでいます。','工廠的自動化正在推進。'),
  'おまたせしまし':P('おまたせしました','讓您久等了','おまたせしました。コーヒーです。','讓您久等了，這是您的咖啡。'),
  'かしこまりまし':P('かしこまりました','知道了；遵命（對客人或上司）','かしこまりました。すぐにお持ちします。','好的，馬上為您送來。'),
  'お手伝いさ':S('お手伝いさん'),'思い掛けな':S('思い掛けない'),'じゅうたん':S(kana='じゅうたん'),
  '消極的':S(kana='しょうきょくてき',zh='消極的',ex='彼は新しい計画に消極的です。',exz='他對新計畫很消極。'),
  'だいいち':S(kana='だいいち'),'引っ繰り返':S('引っ繰り返す'),'引っ繰り返（ひっくりかえる）':S('引っ繰り返る'),
  'レクリェーショ':S('レクリエーション','レクリエーション',zh='休閒娛樂',ex='午後はレクリエーションの時間です。',exz='下午是休閒活動時間。')},
 'n1':{'伊井':D,'取り分':S('取り分け',ex='今年の冬は取り分け寒いです。',exz='今年冬天特別冷。'),'副':D,
  '賛成（さんせい）':D,'しまった（しまった）':D,'しいんと（しいんと）':D,'ミリ（ミリ）':D,'レクリエーション':D}}
def fix():
    log=[];allw={x['w'] for p in (R/'data').glob('words_n*.json') for x in json.loads(p.read_text('utf8'))['words'] if FIX.get(p.name[6:8],{}).get(x['w'],1) is not D}
    SAME='修好後和較簡單等級的同一個字重複（README 規則：保留較簡單的等級）'
    for n,T in FIX.items():
        p=R/f'data/words_{n}.json';raw=p.read_text('utf8');d=json.loads(raw);out=[];hit=set()
        for x in d['words']:
            if x['w'] not in T or x['w'] in hit:out.append(x);continue
            f=T[x['w']];hit.add(x['w'])
            why='、'.join(scan_word(x)) or {**{k:SAME for k in('賛成（さんせい）','しまった（しまった）','しいんと（しいんと）','ミリ（ミリ）','レクリエーション','堅い','硬い')},'アイデア（アイデア）':'和修好的「アイデア」同級重複','副':'「取り分け」的詞性註記被當成單字','アイ':'「アイデア」被截斷','取り分':'缺字尾','待ち合わせ':'缺字尾'}.get(x['w'],'缺字尾')
            if x['w'] in('うん（（感））','それ（（接。感））','できる（（可能。出現。）','どう（（接。副））','はい（（感））','発生）'):why+='；同一個字在別的等級已有正常條目'
            y=None
            if f is not D:
                y=dict(x);y.update({k:v for k,v in f.items() if v is not None})
                b=re.sub('（.*','',y['w']);ty=x['pos'].split('｜')[-1];y['pos']=f"{y['kana']}｜{ty}" if re.search('[一-龯々]',b) and '（' not in y['w'] else ty
                if y['w']!=x['w']:assert y['w'] not in allw,y['w'];allw.add(y['w'])
                out.append(y)
            log.append({'f':p.name,'why':why,'old':x,'new':y})
        miss=set(T)-hit
        if miss:print(n,'找不到（可能已經修過）',sorted(miss))
        d['words']=out;d['count']=len(out)
        if hit:p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+('\n' if raw.endswith('\n') else ''),'utf8')
    if log:LOG.write_text(json.dumps(log,ensure_ascii=False,indent=1)+'\n','utf8')
def scan():
    n=0;L=[]
    for p in sorted((R/'data').glob('words_n*.json')):
        for x in json.loads(p.read_text('utf8'))['words']:
            n+=1;o=scan_word(x)
            if o:L.append((p.name[6:8],x,o))
    return n,L
def show(x):return f"{x['w']}（{x['kana']}）" if '（' not in x['w'] else f"{x['w']}／{x['kana']}"
if __name__=='__main__':
    if len(sys.argv)<2 or sys.argv[1] not in('scan','fix'):sys.exit(__doc__)
    if sys.argv[1]=='fix':fix()
    n,L=scan();print('掃描',n,'字，殘缺',len(L),'筆')
    for a,x,o in L:print(' ',a,x['w'],'|',x['kana'],'|',x['pos'],'|',x['zh'],'|',x['ex'],'←','、'.join(o))
    if len(sys.argv)>2:
        log=json.loads(LOG.read_text('utf8'));de=[g for g in log if not g['new']];up=[g for g in log if g['new']]
        o=['# 日文殘缺條目清理報告','','由 `python3 tools/enrich/clean_ja.py fix` 產生。','',f'- 清除 **{len(de)}** 筆、修正 **{len(up)}** 筆，清理後共 {n} 字。',f'- 清理後再掃描：殘缺 {len(L)} 筆。','',f'## 清除（{len(de)} 筆）','','| 級別 | 條目 | 原本的中文 | 原因 |','|---|---|---|---|']
        o+=[f"| {g['f'][6:8].upper()} | {show(g['old'])} | {g['old']['zh']} | {g['why']} |" for g in de]
        o+=['',f'## 修正（{len(up)} 筆）','','| 級別 | 原本 | 修正後 | 中文 | 原因 |','|---|---|---|---|---|']
        o+=[f"| {g['f'][6:8].upper()} | {show(g['old'])} | {show(g['new'])} | {g['new']['zh']} | {g['why']} |" for g in up]
        q=R/'tools/enrich/ja_suspect.txt'
        if q.exists():
            s=[l for l in q.read_text('utf8').splitlines() if l];o+=['',f'## 沒有改、建議人工確認（{len(s)} 筆）','','這些不是殘缺，但「寫法＋讀音」在 JMdict 日文字典查不到這個組合，可能是讀音填錯，也可能是罕見寫法。','','| 級別 | 寫法 | 讀音 | 中文 |','|---|---|---|---|']+['| '+' | '.join(l.split('\t'))+' |' for l in s]
        pathlib.Path(sys.argv[2]).write_text('\n'.join(o)+'\n','utf8')
    sys.exit(bool(L))
