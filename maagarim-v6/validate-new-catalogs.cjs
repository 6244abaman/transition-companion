// Validator for part 13 (new catalogs). Usage: node validate-new-catalogs.cjs
const fs=require('fs'),path=require('path');
const NEW=path.join(__dirname,'new'), ROOT=path.join(__dirname,'..');
const ALLOWED={
 fields:['trades','engineering','tech_cs','design_media','education','security','business','sport','hospitality','agri_env','health','psych_social'],
 goals:['study','job','fast_money','big_trip','business','driving','own_place','bagrut_psy','marriage','money_order','rest','unsure'],
 needs:['money','rights','housing','job','direction','lonely','mood'],
 nowStatus:['work_full','work_part','work_preferred','job_seeking','not_working','lost_job_reserve','studying','mechina','training'],
 likes:['hands','tech','people','creative','business','safety','outdoors','precision'],
 workplace:['site','office','lab','people','home'],
 schedule:['day','evening','online','flexible'],
 physical:['low','medium','high'],
 region:['north','haifa','center','tel_aviv','jerusalem','south','judea_samaria','all'],
 cost:['free','small_selfpay','paid','deposit_ok'],
 audience:['combat','support','lone','oleh','haredi','minority','ethiopian','wounded','orphan','reservist','national_service','periphery','everyone','hesder'],
};
const EXPECTED=['preferred_work','employers','degrees_institutions','degrees_programs','deadlines_calendar','cost_of_living','mentoring','volunteering','entrepreneurship','worker_rights','big_trip','military_recognition'];
const DATE=/^\d{4}-\d{2}-\d{2}$/, ID=/^[a-z0-9_]+$/;
const errors=[], warn={};
const W=(k)=>{warn[k]=(warn[k]||0)+1};
const E=(f,id,m)=>{if(errors.length<300)errors.push(`${f} ${id}: ${m}`); else errors.length++;};
// existing ids
const existing=new Set();
const addIds=(txt,re)=>{let m;while((m=re.exec(txt)))existing.add(m[1]);};
addIds(fs.readFileSync(path.join(ROOT,'maagarim/benefits-registry.js'),'utf8'),/\bid:\s*['"]([A-Za-z0-9_.\-]+)['"]/g);
for(const f of ['professions/courses-v6.json','professions/professions.he-en.json']) addIds(fs.readFileSync(path.join(ROOT,f),'utf8'),/"id":\s*"([^"]+)"/g);
for(const f of fs.readdirSync(path.join(__dirname,'existing')).filter(x=>x.endsWith('.json'))) addIds(fs.readFileSync(path.join(__dirname,'existing',f),'utf8'),/"id":\s*"([^"]+)"/g);
// load new
const files=fs.readdirSync(NEW).filter(f=>f.endsWith('.json')).sort();
const all=new Map(), byCat={}, refs=[];
for(const f of files){
  let raw=fs.readFileSync(path.join(NEW,f));
  let txt; try{txt=new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch(e){E(f,'-','not valid UTF-8');continue;}
  let doc; try{doc=JSON.parse(txt);}catch(e){E(f,'-','invalid JSON '+e.message);continue;}
  if(!doc.catalog||!Array.isArray(doc.records)||!doc.summary){E(f,'-','missing catalog/records/summary');continue;}
  const c=byCat[doc.catalog]=byCat[doc.catalog]||{files:[],n:0,nc:0,summaryCount:doc.summary.count,parts:doc.parts};
  c.files.push(f); c.n+=doc.records.length;
  if(doc.summary.countInThisFile!==doc.records.length)E(f,'-','summary.countInThisFile mismatch');
  if(!doc.summary.missingSources||!doc.summary.missingSources.he||!doc.summary.missingSources.en)E(f,'-','summary.missingSources he/en');
  for(const r of doc.records){
    const id=r.id;
    if(!ID.test(id||''))E(f,id,'bad id');
    if(all.has(id))E(f,id,'duplicate id (also in '+all.get(id)+')'); all.set(id,f);
    if(existing.has(id))W('id_shadows_existing');
    for(const k of ['title','desc']){const t=r[k]; if(!t||typeof t.he!=='string'||!t.he.trim()||typeof t.en!=='string'||!t.en.trim())E(f,id,k+' needs non-empty he+en');}
    if(typeof r.needsCheck!=='boolean')E(f,id,'needsCheck must be boolean');
    if(r.needsCheck){c.nc++; if(!r.needsCheckNote)W('needsCheck_without_note');}
    if(!DATE.test(r.verified||''))E(f,id,'verified date');
    if(!Array.isArray(r.sources)||!r.sources.length)E(f,id,'no sources');
    else for(const s of r.sources){ if(!/^https?:\/\//.test(s.url||''))E(f,id,'source url'); if(!DATE.test(s.verified||''))E(f,id,'source verified'); if(!s.name||!s.name.he||!s.name.en)E(f,id,'source name he/en');}
    if(!r.tags||typeof r.tags!=='object')E(f,id,'no tags');
    else for(const [k,v] of Object.entries(r.tags)){ if(!ALLOWED[k]){E(f,id,'unknown tag group '+k);continue;} for(const x of v) if(!ALLOWED[k].includes(x))E(f,id,`tag ${k}=${x} not allowed`);}
    // deep walk
    const walk=(o,p)=>{
      if(Array.isArray(o))return o.forEach((x,i)=>walk(x,p+'['+i+']'));
      if(o&&typeof o==='object'){
        const ks=Object.keys(o);
        if(ks.length===2&&ks.includes('he')&&ks.includes('en')){
          if(o.he===null&&o.en===null) return; // whole value unknown
          if(Array.isArray(o.he)||Array.isArray(o.en)){
            const ok=Array.isArray(o.he)&&Array.isArray(o.en)&&o.he.length===o.en.length&&o.he.concat(o.en).every(x=>typeof x==='string'&&x.trim());
            if(!ok){ if(r.needsCheck) W('text_list_mismatch(needsCheck)'); else E(f,id,p+' he/en lists must match'); }
            return;
          }
          const okh=typeof o.he==='string'&&o.he.trim(), oke=typeof o.en==='string'&&o.en.trim();
          if(!okh||!oke){ if(r.needsCheck) W('text_missing_one_language(needsCheck)'); else E(f,id,p+' text needs he+en'); }
          return;
        }
        for(const [k,v] of Object.entries(o)){
          if(['value','min','max','amount','fee','grant'].includes(k)&&v!==null&&typeof v!=='number'&&!(typeof v==='object'))E(f,id,`${p}.${k} must be number|null`);
          if(typeof v==='string'&&/^\d{4}-\d{1,2}(-\d{1,2})?$/.test(v)&&!DATE.test(v)&&!['asOf','period'].includes(k))E(f,id,`${p}.${k} date not YYYY-MM-DD: ${v}`);
          if(/(^date$|Date$|^opens$|^closes$|^start$|^end$|^verified$)/.test(k)&&v!==null&&typeof v==='string'&&!DATE.test(v))E(f,id,`${p}.${k} not YYYY-MM-DD: ${v}`);
          if(typeof v==='number'&&!Number.isFinite(v))E(f,id,`${p}.${k} non-finite`);
          if(k==='daysAfterDischarge'&&v!==null&&typeof v!=='number'&&typeof v!=='object')E(f,id,'daysAfterDischarge must be number|object|null');
          walk(v,p+'.'+k);
        }
      }
    };
    walk(r,'');
    for(const k of ['relatedIds','existingIds','linkedIds']) if(Array.isArray(r[k])) r[k].forEach(x=>refs.push([f,id,k,x]));
    for(const k of ['preferredWorkSectorId','institutionId','programOf']) if(typeof r[k]==='string') refs.push([f,id,k,r[k]]);
  }
}
for(const [f,id,k,x] of refs) if(!all.has(x)&&!existing.has(x)) E(f,id,`${k} -> unknown id ${x}`);
for(const [cat,c] of Object.entries(byCat)) if(c.summaryCount!==c.n) E(cat,'-',`summary.count ${c.summaryCount} != records ${c.n}`);
for(const cat of EXPECTED) if(!byCat[cat]) E(cat,'-','catalog file missing');
console.log('Catalogs:'); for(const [cat,c] of Object.entries(byCat)) console.log(`  ${cat.padEnd(22)} ${String(c.n).padStart(6)} records, needsCheck ${c.nc}  [${c.files.join(', ')}]`);
console.log('Total records:',all.size,' existing ids known:',existing.size);
console.log('Warnings:',JSON.stringify(warn));
if(errors.length){console.log('ERRORS ('+errors.length+'):');errors.slice(0,300).forEach(e=>console.log('  '+e));process.exit(1);}
console.log('VALIDATION PASSED');
