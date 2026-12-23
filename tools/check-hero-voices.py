#!/usr/bin/env python3
"""檢查 data/hero-voices.json：角色齊全、每種情境句數、重複句、簡體字／亂碼、語音與音效參數範圍。
用法：python3 tools/check-hero-voices.py   （有錯誤時 exit 1）"""
import json, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / 'data/hero-voices.json').read_text(encoding='utf-8'))
KEYS = ['enter', 'tap', 'study', 'attack', 'skill', 'hurt', 'correct', 'wrong', 'win', 'lose']
MIN = {'enter': 8, 'tap': 8, 'study': 8}   # 非對錯台詞要多一點，其他情境至少 3 句
# 常見簡體字（繁體不會用到的字形）
SIMP = set('这个们来时会对错习单词记开关门问闻间听说读写话语谁请让认识应该过还进远运动车东风飞马鸟鱼龙剑战胜输赢强热无为么样种点灯钱银铁钟错长张红绿线级练绝给经结继续总约纪纸终组细织节药药叶号头买卖书画电视图国园圆场坏块声处备复够梦头实宝审宫宽对寻导将层岁币师带帮应库庆废异弃张弯归录彻忆怀态怜总恋恶惊惧惨惯愿')
err = []
heroes = json.loads((ROOT / 'data/heroes.json').read_text(encoding='utf-8'))
names = {k: v['name'] for k, v in heroes.items() if isinstance(v, dict) and 'name' in v}
if list(D['scenes']) != KEYS: err.append('scenes 欄位不符')
if list(D['heroes']) != [f'h{i}' for i in range(13)]: err.append('角色不是 h0～h12')
seen, per = {}, Counter()
for hid, h in D['heroes'].items():
    if hid in names and names[hid] != h['name']: err.append(f'{hid} 名稱和 heroes.json 不同：{h["name"]}')
    v = h['voice']
    if not 0 < v['pitch'] <= 2 or not .5 <= v['rate'] <= 2: err.append(f'{hid} 音高／語速超出範圍')
    if list(h['lines']) != KEYS: err.append(f'{hid} 情境不齊')
    for k, L in h['lines'].items():
        if len(L) < MIN.get(k, 3): err.append(f'{hid}.{k} 只有 {len(L)} 句')
        for t in L:
            per[k] += 1
            if not t.strip() or t != t.strip() or len(t) > 30: err.append(f'{hid}.{k} 空白或太長：{t!r}')
            bad = SIMP & set(t)
            if bad: err.append(f'{hid}.{k} 疑似簡體字 {bad}：{t}')
            if re.search(r'[\ufffd\u0000-\u001f]', t): err.append(f'{hid}.{k} 亂碼：{t!r}')
            n = re.sub(r'\W', '', t)
            if n in seen: err.append(f'重複句：{t}（{seen[n]}、{hid}.{k}）')
            seen[n] = f'{hid}.{k}'
    if not h['sfx']['layers']: err.append(f'{hid} 沒有音效')
    for l in h['sfx']['layers']:
        if l['type'] not in ('sine', 'square', 'sawtooth', 'triangle', 'noise') or (l['type'] == 'noise' and not l.get('filter')): err.append(f'{hid} 音效類型錯誤 {l}')
        if not (20 <= l['f0'] <= 12000 and 20 <= l['f1'] <= 12000 and 0 < l['d'] <= 1.5 and 0 <= l['t'] <= 1.5 and 0 < l['g'] <= .35): err.append(f'{hid} 音效參數超出範圍 {l}')
if len({json.dumps(h['sfx']['layers']) for h in D['heroes'].values()}) != len(D['heroes']): err.append('有角色的音效完全相同')
print(f'角色 {len(D["heroes"])} 隻・台詞 {sum(per.values())} 句')
print('　'.join(f'{D["scenes"][k]} {per[k]}' for k in KEYS))
print('\n'.join('✗ ' + e for e in err) or '✓ 全部通過，0 錯誤')
sys.exit(bool(err))
