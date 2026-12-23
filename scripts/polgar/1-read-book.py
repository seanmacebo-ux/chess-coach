"""Boards and answers out of the Polgar PDF.

First:  pdftotext -raw polgar-5334-problems.pdf <folder>/raw.txt
Then:   python3 1-read-book.py <folder>
Keep <folder> outside this repository: it holds the whole book.
"""
import re,json,collections,sys
S=sys.argv[1].rstrip('/')+'/'
t=open(S+'raw.txt',errors='replace').read()
lines=[l.strip() for l in t.replace('\f','\n').split('\n')]
M=dict(zip('KQRBNPJLSAMOkqrbnpjlsamo','KQRBNPKQRBNPkqrbnpkqrbnp')); E='0Z'
# light squares are Z/KQRBNP..., dark are 0/JLSAMO: used below as a second check on every square
out={};bad=[];marks=collections.Counter()
i=0
while i<len(lines):
    m=re.match(r'No\. ?(\d+)\s*(.*)$',lines[i])
    if m:
        n=int(m[1]); tail=m[2]; rows=[];j=i+1;extra=[]
        while j<len(lines) and len(rows)<8 and j<i+60:
            l=lines[j]
            if re.fullmatch(r'[0ZKQRBNPJLSAMOkqrbnpjlsamo]{8}',l): rows.append(l)
            elif re.match(r'No\. ?\d+',l): break
            elif not re.fullmatch(r'[1-8]',l): extra.append(l)
            j+=1
        marks[tail[:4] if n<4463 else '*']+=1
        if len(rows)==8: out.setdefault(n,(rows,tail,extra))
        else: bad.append((n,len(rows)))
        i=j
    else: i+=1
fens={}
wrong=0
for n,(rows,tail,extra) in out.items():
    f=[]
    for r,row in enumerate(rows):
        s='';e=0
        for c,ch in enumerate(row):
            light=(r+c)%2==1
            if ch in E:
                e+=1
                if (ch=='Z')!=light: wrong+=1
            else:
                if e: s+=str(e);e=0
                s+=M[ch]
                if (ch in 'KQRBNPkqrbnp')!=light: pass
        if e:s+=str(e)
        f.append(s)
    fens[n]=dict(b='/'.join(f),tail=tail,extra=extra[:6])
print(len(fens),'boards; missing',[n for n in range(1,5335) if n not in fens][:40],len(bad),'bad; colour clashes',wrong)
print(marks.most_common(12)); print(repr([fens[k] for k in (1,4,31,4463,5063,5207) if k in fens]))
json.dump(fens,open(S+'boards.json','w'))

# ---- answers ----
t=open(S+'raw.txt',errors='replace').read().replace('\f','\n'); i=t.index('(1) 1.Q×g7#'); t=t[i:]
# each answer starts with (n); inner variations use "( 1..." with a space, so they do not collide
parts=re.split(r'(?m)^\((\d{1,4})\) ',t); sol={}
for k in range(1,len(parts),2):
    n=int(parts[k]); sol.setdefault(n,re.sub(r'\s+',' ',parts[k+1]).strip())
B=json.load(open(S+'boards.json')); out=[]
for n in range(1,5335):
    b=B[str(n)]; s=sol.get(n,''); m=re.match(r'(\d+)\.(\.\.)?\s*(\S+)',s)
    side='b' if b['tail'].startswith('ç') else 'w' if b['tail'].startswith('xk') else ('b' if m and m[2] else 'w')
    out.append(dict(n=n,b=b['b'],side=side,first=(m[3].replace('×','x') if m else None),sol=s[:400]))
print('no answer',[o['n'] for o in out if not o['first']][:30]); print(collections.Counter(o['side'] for o in out))
json.dump(out,open(S+'polgar.json','w'))
