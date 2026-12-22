#!/usr/bin/env python3
"""把主題分類標籤「加」進單字的 tags（絕不刪除、不改順序），輸出到 data/enriched/，原檔不動。
分類表：topics_*.txt，@主題 開頭換主題，後面是以空白分隔的單字（字裡的空格寫成 _；尾端 _ = 不採用的候選字，會略過）。
用法：python3 tools/enrich/apply_topics.py <分類表.txt>"""
import json,sys,pathlib,collections
TOPICS=['海洋生物','動物','飲食','生活用品','交通旅遊','校園學習','職場工作','情緒與動作']
R=pathlib.Path(__file__).resolve().parents[2]
def load(p):
    m=collections.defaultdict(set);t=None
    for l in pathlib.Path(p).read_text('utf8').splitlines():
        if l.startswith('@'):t=l[1:].strip();assert t in TOPICS,t;continue
        if l.startswith('//'):continue
        for w in l.split():
            if w.endswith('_'):continue
            m[w.replace('_',' ')].add(t)
    return m
if __name__=='__main__':
    m=load(sys.argv[1]);out=R/'data/enriched';out.mkdir(exist_ok=True);seen=set();cnt=collections.Counter();n=tagged=0
    for f in sorted((R/'data').glob('words_*.json')):
        d=json.loads(f.read_text('utf8'))
        for w in d['words']:
            n+=1;ts=[t for t in TOPICS if t in m.get(w['w'],())]
            if w['w'] in m:seen.add(w['w'])
            w['tags']=w['tags']+[t for t in ts if t not in w['tags']];cnt.update(ts);tagged+=bool(ts)
        (out/f.name).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+('\n' if f.read_text('utf8').endswith('\n') else ''),'utf8')
    miss=sorted(set(m)-seen)
    print('總字數',n,'有主題',tagged,dict(cnt));print('分類表裡找不到的字',miss)
