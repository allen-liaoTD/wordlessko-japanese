"""JLPT 完整模擬卷的規格：每級、每種細分題型的題數。build-jlpt.py 和 validate-jlpt.py 共用。"""
# subtype: (大類, 中文名, 日文名)
SUB={
 'kanji_read':('moji_goi','漢字讀法','漢字読み'),'kanji_write':('moji_goi','漢字書寫','漢字表記'),
 'word_form':('moji_goi','詞語構成','語形成'),'context':('moji_goi','文脈規定','文脈規定'),
 'paraphrase':('moji_goi','近義替換','言い換え類義'),'usage':('moji_goi','用法','用法'),
 'grammar_form':('bunpo','文法形式判斷','文法形式の判断'),'sentence_order':('bunpo','句子排序 ★','文の組み立て'),
 'text_grammar':('bunpo','文章文法','文章の文法'),
 'read_short':('dokkai','短篇閱讀','内容理解（短文）'),'read_mid':('dokkai','中篇閱讀','内容理解（中文）'),
 'read_long':('dokkai','長篇閱讀','内容理解（長文）'),'read_integrated':('dokkai','統合理解（閱讀）','統合理解'),
 'read_claim':('dokkai','主張理解','主張理解（長文）'),'read_info':('dokkai','情報檢索','情報検索'),
 'listen_task':('choukai','課題理解','課題理解'),'listen_point':('choukai','重點理解','ポイント理解'),
 'listen_gist':('choukai','概要理解','概要理解'),'listen_utterance':('choukai','發話表現','発話表現'),
 'listen_quick':('choukai','即時應答','即時応答'),'listen_integrated':('choukai','統合理解（聽力）','統合理解'),
}
SPEC={
 'N5':dict(kanji_read=12,kanji_write=8,context=10,paraphrase=5,grammar_form=16,sentence_order=5,text_grammar=5,read_short=3,read_mid=2,read_info=1,listen_task=7,listen_point=6,listen_utterance=5,listen_quick=6),
 'N4':dict(kanji_read=9,kanji_write=6,context=10,paraphrase=5,usage=5,grammar_form=15,sentence_order=5,text_grammar=5,read_short=4,read_mid=4,read_info=2,listen_task=8,listen_point=7,listen_utterance=5,listen_quick=8),
 'N3':dict(kanji_read=8,kanji_write=6,context=11,paraphrase=5,usage=5,grammar_form=13,sentence_order=5,text_grammar=5,read_short=4,read_mid=6,read_long=4,read_info=2,listen_task=6,listen_point=6,listen_gist=3,listen_utterance=4,listen_quick=9),
 'N2':dict(kanji_read=5,kanji_write=5,word_form=5,context=7,paraphrase=5,usage=5,grammar_form=12,sentence_order=5,text_grammar=5,read_short=5,read_mid=8,read_integrated=2,read_claim=3,read_info=2,listen_task=5,listen_point=6,listen_gist=5,listen_quick=11,listen_integrated=4),
 'N1':dict(kanji_read=6,context=7,paraphrase=6,usage=6,grammar_form=10,sentence_order=5,text_grammar=5,read_short=4,read_mid=9,read_long=4,read_integrated=2,read_claim=4,read_info=2,listen_task=6,listen_point=7,listen_gist=6,listen_quick=12,listen_integrated=4),
}
THREE={'listen_quick','listen_utterance'}      # 三選一
SPOKEN={'listen_quick','listen_utterance','listen_gist'}  # 選項用念的，作答前不顯示
SETS=10
if __name__=='__main__':
    for l,s in SPEC.items():print(l,sum(s.values()),'聽解',sum(v for k,v in s.items() if k.startswith('listen')))
