#!/usr/bin/env python3
"""lp-preview の index.html に、第三回 社内ハッカソンのバナーを1回だけ入れる。
使い方: python3 -I insert_banner.py <元のindex.html> <banner-snippet.html> <出力先index.html>
入れる位置（「ARCHIVE これまでに開催したハッカソン」の見出しの直後）が1か所でなければ、何も書かずに止まる。"""
import re, sys

src, snip, out = sys.argv[1:4]
html = open(src, encoding='utf-8', newline='').read()
s = open(snip, encoding='utf-8').read()

MARK = '<h3 class="ev-h" style="margin-top:64px"><small>ARCHIVE</small>これまでに開催したハッカソン</h3>'
GRID = '<div class="ev-grid">'
if 'class="lx-card"' in html:
    sys.exit('止めました: バナーはもう入っています')
n = html.count(MARK)
if n != 1:
    sys.exit(f'止めました: 入れる位置の見出しが {n} か所あります（1か所のはず）')
i = html.index(MARK) + len(MARK)
j = html.find(GRID, i)
if j < 0 or html[i:j].strip():
    sys.exit('止めました: 見出しの直後が過去開催カードの並びになっていません')

style = re.search(r'<style>.*?</style>', s, re.S)
block = re.search(r'<div class="lx">.*?\n</div>', s, re.S)
if not style or not block or block.group(0).count('class="lx-card"') != 1:
    sys.exit('止めました: banner-snippet.html の中身が想定と違います')

ins = '\n' + style.group(0) + '\n' + block.group(0) + '\n'
html = html[:i] + ins + html[i:]
open(out, 'w', encoding='utf-8', newline='').write(html)
print(f'入れました: {len(ins)} 文字を「これまでに開催したハッカソン」の見出しの直後に追加 → {out}')
