#!/usr/bin/env python3
"""Apply lone-hesder patches to a COPY of the catalogs. Usage: apply-lone-hesder.py SRC_CLAUDE_FIX OUT_CLAUDE_FIX"""
import json,os,sys,shutil
SRC,OUT=sys.argv[1],sys.argv[2]
P=os.path.join(SRC,'maagarim-v6','lone-hesder')
def cp(rel):
    d=os.path.join(OUT,rel); os.makedirs(os.path.dirname(d),exist_ok=True); shutil.copy(os.path.join(SRC,rel),d)
for rel in ['maagarim/benefits-registry.js','professions/courses-v6.json','professions/professions.he-en.json','maagarim-v6/validate-v6.cjs','maagarim-v6/validate-new-catalogs.cjs']: cp(rel)
for sub in ['existing','new']:
    for f in os.listdir(os.path.join(SRC,'maagarim-v6',sub)):
        if f.endswith('.json'): cp(f'maagarim-v6/{sub}/{f}')
L=lambda rel: json.load(open(os.path.join(OUT,rel),encoding='utf-8'))
def S(rel,d): json.dump(d,open(os.path.join(OUT,rel),'w',encoding='utf-8'),ensure_ascii=False,indent=1)
def setpath(r,k,v):
    if k.endswith('_add'):
        k=k[:-4]; parts=k.split('.'); o=r
        for x in parts[:-1]: o=o.setdefault(x,{})
        lst=o.setdefault(parts[-1],[])
        for x in v:
            if x not in lst: lst.append(x)
        return
    parts=k.split('.'); o=r
    for x in parts[:-1]: o=o.setdefault(x,{})
    o[parts[-1]]=v
log=[]
def apply(rel,key,patchf):
    d=L(rel); pt=json.load(open(os.path.join(P,patchf),encoding='utf-8'))
    recs=d[key]; ids={r['id']:r for r in recs}
    adds=pt['add'] if isinstance(pt['add'],list) else pt['add'].get(key,[])
    for a in adds:
        if a['id'] in ids: raise SystemExit(f'{patchf}: add id {a["id"]} already exists')
        recs.append(a); ids[a['id']]=a
    n=0
    for u in pt['update']:
        if u['id'] not in ids: continue
        for k,v in u['set'].items(): setpath(ids[u['id']],k,v)
        n+=1
    sm=d.get('summary')
    if isinstance(sm,dict):
        for ck in ['count','countInThisFile']:
            if isinstance(sm.get(ck),int): sm[ck]=len(recs)
        if isinstance(sm.get('needsCheckIds'),list):
            for a in adds:
                if a.get('needsCheck') and a['id'] not in sm['needsCheckIds']: sm['needsCheckIds'].append(a['id'])
            sm['needsCheckCount']=len(sm['needsCheckIds'])
    S(rel,d); log.append((patchf,key,len(adds),n))
    return pt
apply('maagarim-v6/existing/benefits.v6.json','items','benefits.lone-hesder.patch.json')
apply('maagarim-v6/existing/scholarships.v6.json','items','scholarships.lone-hesder.patch.json')
apply('maagarim-v6/existing/contacts.v6.json','contacts','contacts.lone-hesder.patch.json')
kb=json.load(open(os.path.join(P,'knowledge-base.lone-hesder.patch.json'),encoding='utf-8'))
d=L('maagarim-v6/existing/knowledge-base.v6.json')
allids={}
for sec in ['topics','faq','glossary']:
    for r in d[sec]: allids[r['id']]=r
    for a in kb['add'][sec]:
        if a['id'] in allids: raise SystemExit('kb dup '+a['id'])
        d[sec].append(a); allids[a['id']]=a
n=0
for u in kb['update']:
    if u['id'] in allids:
        for k,v in u['set'].items(): setpath(allids[u['id']],k,v)
        n+=1
S('maagarim-v6/existing/knowledge-base.v6.json',d); log.append(('kb','topics/faq/glossary',sum(len(kb['add'][s]) for s in kb['add']),n))
apply('maagarim-v6/new/mentoring.json','records','mentoring.lone-hesder.patch.json')
apply('maagarim-v6/new/deadlines-calendar.json','records','deadlines-calendar.lone-hesder.patch.json')
apply('professions/courses-v6.json','courses','courses.lone-hesder.patch.json')
t=L('maagarim-v6/existing/tags.v6.json')
au=t['tags']['audience']
if isinstance(au,list):
    if 'hesder' not in au: au.append('hesder')
else: au.setdefault('hesder',{"he":"בני ישיבות הסדר","en":"Hesder yeshiva students"})
S('maagarim-v6/existing/tags.v6.json',t)
v=open(os.path.join(OUT,'maagarim-v6/validate-new-catalogs.cjs'),encoding='utf-8').read().replace("'periphery','everyone'],","'periphery','everyone','hesder'],",1)
open(os.path.join(OUT,'maagarim-v6/validate-new-catalogs.cjs'),'w',encoding='utf-8').write(v)
for l in log: print(*l)
