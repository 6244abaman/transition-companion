#!/usr/bin/env node
// Validator for maagarim v6 (existing/*.json). Usage: node validate-v6.cjs [dir]
const fs=require('fs'),path=require('path');
const DIR=process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(__dirname,'existing');
const L=f=>JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'));
const errs=[],warns=[]; const E=(f,m)=>errs.push(f+': '+m), W=(f,m)=>warns.push(f+': '+m);
const TG=L('tags.v6.json'); const ALLOWED={}; for(const [g,v] of Object.entries(TG.tags)) ALLOWED[g]=new Set(Array.isArray(v)?v:Object.keys(v));
const LEGACY_GROUPS=new Set(['studyStage']); // r5 benefits-registry tag group, kept for the live matcher
const ELIG=new Set([...TG.eligKeys.allowedBySpec,...TG.eligKeys.legacyEngineKeys.keys]);
const DATE=/^\d{4}-\d{2}-\d{2}$/; const DATEKEY=/^(verified|checked|checkedAt|date|opens|closes|effectiveFrom|effectiveTo|pageUpdated|reviewedAt|nextReviewDue|generated|asOf|updated|verifiedV6)$/;
const TS=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/; // r5 timestamps (checkedAt/reviewedAt) are UTC ISO; allowed
const okDate=s=>{ if(TS.test(s)) s=s.slice(0,10); if(!DATE.test(s)) return false; const d=new Date(s+'T00:00:00Z'); return !isNaN(d)&&d.toISOString().slice(0,10)===s; };
function walk(f,o,p){ if(Array.isArray(o)) return o.forEach((x,i)=>walk(f,x,p+'['+i+']'));
  if(!o||typeof o!=='object') return;
  for(const [k,v] of Object.entries(o)){ const q=p+'.'+k;
    if(DATEKEY.test(k)&&typeof v==='string'&&!(k==='asOf'&&/^\d{4}$/.test(v))&&!okDate(v)) E(f,'bad date '+q+'='+v);
    if(/^(min|max|value|daysAfterDischarge|monthsAfterDischarge|yearsAfterDischarge|volunteerHours|withinYears)$/.test(k)&&v!==null&&v!==undefined&&typeof v!=='number'&&typeof v!=='object') E(f,'non-numeric '+q+'='+JSON.stringify(v));
    walk(f,v,q); } }
function checkTags(f,id,t){ if(!t) return; for(const [g,arr] of Object.entries(t)){ if(!ALLOWED[g]){ if(LEGACY_GROUPS.has(g)) W(f,id+' legacy tag group '+g+' (r5 matcher; kept)'); else E(f,id+' unknown tag group '+g); continue;} for(const x of arr||[]) if(!ALLOWED[g].has(x)) E(f,id+' tag '+g+':'+x+' not allowed'); } }
function checkElig(f,id,e){ if(!e||typeof e!=='object') return; for(const k of Object.keys(e)) if(!ELIG.has(k)) E(f,id+' elig key '+k+' not allowed'); }
function uniq(f,arr){ const s=new Set(); for(const x of arr){ if(!x.id){E(f,'record without id');continue;} if(s.has(x.id)) E(f,'duplicate id '+x.id); s.add(x.id);} return s; }
const has=x=>x!==null&&x!==undefined;
function sourced(f,id,obj,rec,what){ const url=obj.source||obj.url||rec.source?.url||rec.url||rec.sourceUrl; const ver=obj.verified||rec.verified||rec.source?.verified||rec.checked||rec.checkedAt;
  if(!url) (rec.needsCheck||obj.needsCheck?W:E)(f,id+' '+what+' has a value but no source URL'); if(!ver) E(f,id+' '+what+' has a value but no verified date'); }
const files=fs.readdirSync(DIR).filter(x=>x.endsWith('.v6.json')); const DATA={}; for(const x of files){ try{DATA[x]=L(x); walk(x,DATA[x],'$');}catch(e){E(x,'JSON parse: '+e.message);} }
// benefits
const B=DATA['benefits.v6.json'].items; const bIds=uniq('benefits',B);
for(const b of B){ checkTags('benefits',b.id,b.tags); checkElig('benefits',b.id,b.elig);
  if(!b.title?.he||!b.title?.en) E('benefits',b.id+' missing he/en title');
  if(b.amount&&(has(b.amount.min)||has(b.amount.max))) sourced('benefits',b.id,b.amount,b,'amount');
  if(b.deadline&&(has(b.deadline.date)||has(b.deadline.daysAfterDischarge)||has(b.deadline.yearsAfterDischarge)||has(b.deadline.monthsAfterDischarge))) sourced('benefits',b.id,b.deadline,b,'deadline');
  for(const r of b.relatedIds||[]) if(!bIds.has(r)) E('benefits',b.id+' relatedIds -> missing '+r);
  if(!b.source?.url) W('benefits',b.id+' has no source URL'); }
// scholarships
const S=DATA['scholarships.v6.json'].items; const sIds=uniq('scholarships',S);
for(const s of S){ checkTags('scholarships',s.id,s.tags); checkElig('scholarships',s.id,s.elig); if(s.amount&&(has(s.amount.min)||has(s.amount.max))) sourced('scholarships',s.id,s.amount,s,'amount');
  if(s.registryId&&!bIds.has(s.registryId)) E('scholarships',s.id+' registryId -> missing '+s.registryId); }
// contacts
const C=DATA['contacts.v6.json'].contacts; const cIds=uniq('contacts',C);
for(const c of C){ for(const h of c.handlesIds||[]) if(!bIds.has(h)&&!sIds.has(h)) E('contacts',c.id+' handlesIds -> missing '+h); }
// localities
const LO=DATA['localities.v6.json'].localities; uniq('localities',LO); const lIds=new Set(LO.map(l=>l.id));
for(const l of LO){ if(l.youthCenterId&&!cIds.has(l.youthCenterId)) E('localities',l.id+' youthCenterId -> missing '+l.youthCenterId); for(const b of l.localBenefitIds||[]) if(!bIds.has(b)) E('localities',l.id+' localBenefitIds -> missing '+b);
  if(l.region&&!ALLOWED.region.has(l.region)) E('localities',l.id+' region '+l.region); }
for(const b of B) for(const li of b.localityIds||[]) if(!lIds.has(li)) E('benefits',b.id+' localityIds -> missing '+li);
for(const c of C) for(const li of c.localityIds||[]) if(!lIds.has(li)) E('contacts',c.id+' localityIds -> missing '+li);
// updates
const U=DATA['benefits-updates.v6.json'].items; uniq('updates',U);
for(const u of U){ for(const a of u.affectsIds||[]) if(!bIds.has(a)&&!sIds.has(a)) E('updates',u.id+' affectsIds -> missing '+a); if(u.audience) for(const a of [].concat(u.audience)) if(!ALLOWED.audience.has(a)) E('updates',u.id+' audience '+a);
  if(u.region) for(const r of [].concat(u.region)) if(!ALLOWED.region.has(r)) E('updates',u.id+' region '+r); }
// KB
const K=DATA['knowledge-base.v6.json']; uniq('kb.topics',K.topics); uniq('kb.faq',K.faq); uniq('kb.guides',K.guides);
for(const q of K.faq){ if(!q.q?.he||!q.q?.en||!q.a?.he||!q.a?.en) E('kb',q.id+' FAQ missing he/en'); for(const t of q.toolLinks||[]) if(!bIds.has(t)) W('kb',q.id+' toolLinks -> not a benefit id '+t); }
// mil dict
const M=DATA['mil-civil-dictionary.v6.json']; let PROF=null; try{PROF=new Set(require(path.join(__dirname,'..','professions','professions.he-en.json')).professions.map(p=>p.id));}catch(e){W('mil','professions file not found; professionIds not resolved');}
for(const part of ['roles','courses','jargon','ranks']) uniq('mil.'+part,M[part]);
for(const r of [...M.roles,...M.courses]){ for(const s of r.skills||[]) if(!M.skills[s]) E('mil',r.id+' skill '+s+' unknown'); if(PROF) for(const p of r.professionIds||[]) if(!PROF.has(p)) E('mil',r.id+' professionId '+p+' unknown'); }
for(const j of M.jargon) for(const s of j.skills||[]) if(!M.skills[s]) E('mil',j.id+' skill '+s+' unknown');
for(const f of M.courseRecognition.facts) if(has(f.value)&&(!f.url||!f.verified)) E('mil','recognition fact without source');
console.log(JSON.stringify({dir:DIR,files:files.length,errors:errs.length,warnings:warns.length},null,0));
errs.slice(0,60).forEach(e=>console.log('ERROR',e)); if(process.argv.includes('--warn')) warns.forEach(w=>console.log('WARN',w)); else if(warns.length) console.log('(run with --warn to list '+warns.length+' warnings)');
process.exit(errs.length?1:0);
