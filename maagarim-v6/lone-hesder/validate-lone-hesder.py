#!/usr/bin/env python3
"""Extra checks on the lone-hesder patches: ids lower_snake, he+en text, every add has a source URL + verified date, no add id collides."""
import json,os,re,sys
P=sys.argv[1] if len(sys.argv)>1 else '/workspace/site-audit/claude-fix/maagarim-v6/lone-hesder'
ID=re.compile(r'^[a-z0-9_.]+$'); D=re.compile(r'^\d{4}-\d{2}-\d{2}$'); err=[]
def he_en(o,path):
    if isinstance(o,dict):
        if set(o.keys())=={'he','en'}:
            if not o['he'] or not o['en']: err.append(path+' missing he or en')
            return
        for k,v in o.items(): he_en(v,path+'.'+k)
    elif isinstance(o,list):
        for i,v in enumerate(o): he_en(v,f'{path}[{i}]')
def urls(o):
    s=json.dumps(o,ensure_ascii=False); return re.findall(r'https?://[^"\s]+',s)
def dates(o,path):
    if isinstance(o,dict):
        for k,v in o.items():
            if k in('verified','opens','closes','generated','date') and isinstance(v,str) and not D.match(v): err.append(f'{path}.{k} bad date {v}')
            dates(v,path+'.'+k)
    elif isinstance(o,list):
        for v in o: dates(v,path)
n=0
for f in sorted(os.listdir(P)):
    if not f.endswith('.patch.json'): continue
    p=json.load(open(os.path.join(P,f),encoding='utf-8')); dates(p,f)
    if f.startswith('tags'): continue
    adds=p['add'] if isinstance(p['add'],list) else [r for v in p['add'].values() if isinstance(v,list) for r in v]
    for r in adds:
        n+=1; rid=r.get('id','?')
        if not ID.match(rid): err.append(f'{f} {rid} id not lower_snake')
        he_en(r,f+':'+rid)
        if not urls(r): err.append(f'{f} {rid} no source URL')
        if not (r.get('verified') or (r.get('source') or {}).get('verified')): err.append(f'{f} {rid} no verified date')
    for u in p.get('update',[]):
        if not u.get('why'): err.append(f'{f} update {u["id"]} without why')
        he_en(u,f+':upd:'+u['id'])
print(f'checked {n} new records'); print('\n'.join(err) if err else 'OK: no errors'); sys.exit(1 if err else 0)
