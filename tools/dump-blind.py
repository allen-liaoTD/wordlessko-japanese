"""匯出不含答案的考卷，給人或 AI 盲測用；也可以對答案。
用法：python3 tools/dump-blind.py n1_01 > 卷.txt
      python3 tools/dump-blind.py n1_01 答案.txt   （答案檔每行「題號 選項號」，例如 12 3）"""
import json,sys,pathlib,re
R=pathlib.Path(__file__).resolve().parent.parent
n=sys.argv[1];d=json.loads((R/f'data/jlpt/{n[:2]}/set_{n[3:]}.json').read_text('utf8'))
if len(sys.argv)>2:
    a={int(m[1]):int(m[2]) for m in re.finditer(r'^\s*(\d+)\s+([1-4])\b',open(sys.argv[2],encoding='utf8').read(),re.M)}
    bad=[i for i in d['items'] if a.get(i['no'])!=i['answer']+1]
    print(n,f"答對 {len(d['items'])-len(bad)}/{len(d['items'])}")
    for i in bad:print(f"  {i['no']} [{i['subtype']}] 作答 {a.get(i['no'])}，標準答案 {i['answer']+1}：{i['options'][i['answer']]}")
    sys.exit()
P={p['id']:p for p in d['passages']};lp=ld=ls=None
for i in d['items']:
    if i['subtype']!=ls:ls=i['subtype'];print(f'\n=== {ls} ===')
    if i.get('passage') and i['passage']!=lp:lp=i['passage'];print('〔文章〕\n'+P[lp]['text'])
    if i.get('dialogue') and i['dialogue']!=ld:ld=i['dialogue'];print('\n'.join(f"{x['speaker']}: {x['text']}" for x in ld))
    print(f"{i['no']}. {i['q']}\n   "+'  '.join(f'{k+1}) {o}' for k,o in enumerate(i['options'])))
