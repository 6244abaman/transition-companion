// Validator for courses-v6.json and professions.he-en.json (Momentum upgrade spec, parts A, B, E, F).
// Usage: node validate-professions-courses.cjs [dir]
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || __dirname;
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
function load(f) { const buf = fs.readFileSync(path.join(dir, f)); return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf)); }
const TAGS = {
  fields: ['trades','engineering','tech_cs','design_media','education','security','business','sport','hospitality','agri_env','health','psych_social'],
  goals: ['study','job','fast_money','big_trip','business','driving','own_place','bagrut_psy','marriage','money_order','rest','unsure'],
  needs: ['money','rights','housing','job','direction','lonely','mood'],
  nowStatus: ['work_full','work_part','work_preferred','job_seeking','not_working','lost_job_reserve','studying','mechina','training'],
  likes: ['hands','tech','people','creative','business','safety','outdoors','precision'],
  workplace: ['site','office','lab','people','home'],
  schedule: ['day','evening','online','flexible'],
  physical: ['low','medium','high'],
  region: ['north','haifa','center','tel_aviv','jerusalem','south','judea_samaria','all'],
  cost: ['free','small_selfpay','paid','deposit_ok'],
  audience: ['combat','support','lone','oleh','haredi','minority','ethiopian','wounded','orphan','reservist','national_service','periphery','everyone'],
};
const ELIG = ['everyone','withinYears','withinYearsExtended','serviceType','reservist','periphery','groups','certificate','needBased','living','mode','needsCheck','note'];
const KINDS = ['college','mod_course','labor_ministry','private'];
const CSCHED = ['day','evening','online','mixed'];
const PTYPE = ['course','practical','degree','apprenticeship','on_the_job'];
const EXISTING = ['division_courses','mechina_funding','hitech_training','combat_mechina','lone_mechina','haredi_tracks','employment_service_courses','itq_program','amirnet_course','spoken_english_course','entrepreneurship_course','course_payroll','course_lifeguard','course_aircon','course_fitness_instructor','course_gym_seeim','course_gym_realis','course_web_design','course_bartending','course_bartending_barmaster','course_data_science','course_basketball','course_martial_arts','course_chef','course_rappelling','course_procurement','course_bookkeeping_peer','ai_hightech_tracks','reservist_admission_tracks'];
const DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z0-9_]+$/;
const isUrl = (u) => typeof u === 'string' && /^https?:\/\/\S+$/.test(u);
const ne = (s) => typeof s === 'string' && s.trim().length > 0;
const num = (x) => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0);
function walkHeEn(o, where) {
  if (Array.isArray(o)) return o.forEach((x, i) => walkHeEn(x, where + '[' + i + ']'));
  if (o && typeof o === 'object') {
    if ('he' in o || 'en' in o) { if (!(o.he === null && o.en === null)) { if (!ne(o.he)) err(where + ': missing he'); if (!ne(o.en)) err(where + ': missing en'); } }
    for (const [k, v] of Object.entries(o)) if (k !== 'he' && k !== 'en') walkHeEn(v, where + '.' + k);
  }
}
function checkTags(t, where, required) {
  if (!t || typeof t !== 'object') return err(where + ': no tags');
  for (const k of required) if (!(k in t)) err(`${where}: tags.${k} missing`);
  for (const [k, v] of Object.entries(t)) {
    if (!TAGS[k]) { err(`${where}: unknown tag key ${k}`); continue; }
    if (!Array.isArray(v)) { err(`${where}: tag ${k} not array`); continue; }
    v.forEach((x) => { if (!TAGS[k].includes(x)) err(`${where}: bad tag ${k}=${x}`); });
  }
}
function range(m, where) { if (!m || !('min' in m) || !('max' in m)) return err(where + ': needs {min,max}'); if (!num(m.min) || !num(m.max)) err(where + ': min/max not numbers'); if (m.min !== null && m.max !== null && m.min > m.max) err(where + ': min>max'); }
function summary(d, f) { if (!d.summary || typeof d.summary.count !== 'number' || !d.summary.text) err(f + ': missing summary {count,text,...} at end of file'); else if (Object.keys(d).pop() !== 'summary') err(f + ': summary must be the last key'); }
// ---------- courses ----------
const courses = []; const cfiles = fs.readdirSync(dir).filter((f) => /^courses-v6(\.part\d+)?\.json$/.test(f));
cfiles.forEach((f) => { const d = load(f); summary(d, f); d.courses.forEach((c) => courses.push(c)); if (d.summary && d.summary.count !== d.courses.length && cfiles.length === 1) err(f + ': summary.count mismatch'); });
const cids = new Set();
courses.forEach((c) => {
  const w = 'course ' + c.id;
  if (!ID.test(c.id || '')) err(w + ': bad id');
  if (cids.has(c.id)) err(w + ': duplicate id'); cids.add(c.id);
  for (const k of ['id','cat','title','desc','source','verified','timing','elig','tags','reason','professionId','durationHours','durationMonths','schedule','cost','locations','startDates','applyBy','prerequisites','credential','salaryAfter','free','status','kind']) if (!(k in c)) err(w + ': missing ' + k);
  if (!['course','study'].includes(c.cat)) err(w + ': bad cat');
  if (!KINDS.includes(c.kind)) err(w + ': bad kind');
  if (!c.source || !isUrl(c.source.url) || !c.source.name) err(w + ': bad source');
  if (!DATE.test(c.verified)) err(w + ': bad verified');
  if (c.schedule !== null && !CSCHED.includes(c.schedule)) err(w + ': bad schedule ' + c.schedule);
  for (const k of ['durationHours','durationMonths']) if (c[k] !== null && !(typeof c[k] === 'number' && c[k] > 0)) err(w + ': bad ' + k);
  const co = c.cost || {};
  if (Object.keys(co).sort().join() !== 'freeFor,full,selfPay,selfPayCombat') err(w + ': cost keys must be full,selfPay,selfPayCombat,freeFor');
  ['full','selfPay','selfPayCombat'].forEach((k) => { if (!num(co[k])) err(w + ': cost.' + k + ' not a number'); });
  if (!Array.isArray(co.freeFor) || co.freeFor.some((x) => !TAGS.audience.includes(x))) err(w + ': bad cost.freeFor');
  if (c.free && co.selfPay) err(w + ': free but selfPay>0');
  if (c.free && !/חינם|ללא עלות|מימון מלא|free|full funding|fully funded/i.test(c.desc.he + ' ' + c.desc.en)) err(w + ': free but desc does not say so');
  if (co.selfPay === null && !c.free && !c.costNeedsCheck && c.status !== 'info') warn(w + ': selfPay null without costNeedsCheck');
  if (!c.elig || typeof c.elig !== 'object') err(w + ': no elig'); else Object.keys(c.elig).forEach((k) => { if (!ELIG.includes(k)) err(w + ': bad elig key ' + k); });
  if (c.elig && c.elig.serviceType && !Array.isArray(c.elig.serviceType)) err(w + ': serviceType must be array');
  if (!Array.isArray(c.startDates) || c.startDates.some((d) => !DATE.test(d))) err(w + ': bad startDates');
  if (c.applyBy !== null && !DATE.test(c.applyBy)) err(w + ': bad applyBy');
  if (!Array.isArray(c.locations) || c.locations.some((l) => !ne(l.city) || !ne(l.cityEn) || !(l.cityCode === null || Number.isInteger(l.cityCode)))) err(w + ': bad locations');
  if (c.applyWindow && !Number.isInteger(c.applyWindow.daysAfterDischarge)) err(w + ': bad applyWindow');
  if (c.prerequisites !== null && (typeof c.prerequisites !== 'object' || !('bagrut' in c.prerequisites) || !('age' in c.prerequisites) || !('english' in c.prerequisites) || !('other' in c.prerequisites) || !isUrl(c.prerequisites.src))) err(w + ': bad prerequisites');
  if (c.credential !== null && (!ne(c.credential.he) || !ne(c.credential.en) || !('issuer' in c.credential) || !isUrl(c.credential.src))) err(w + ': bad credential');
  if (c.credential === null && !c.credentialNeedsCheck) err(w + ': credential null without needsCheck');
  const sa = c.salaryAfter || {}; range(sa, w + '.salaryAfter'); if (sa.min !== null && !isUrl(sa.source)) err(w + ': salaryAfter without source'); if (sa.min === null && !sa.needsCheck) err(w + ': salaryAfter null without needsCheck');
  checkTags(c.tags, w, ['goals','nowStatus','needs','fields','likes','workplace','schedule','physical','region','cost']);
  walkHeEn(c, w);
});
EXISTING.forEach((id) => { if (!cids.has(id)) err('existing id missing: ' + id); });
// ---------- professions ----------
const profs = []; const pfiles = fs.readdirSync(dir).filter((f) => /^professions\.he-en(\.part\d+)?\.json$/.test(f));
pfiles.forEach((f) => { const d = load(f); summary(d, f); d.professions.forEach((p) => profs.push(p)); });
const pids = new Set(profs.map((p) => p.id)); if (pids.size !== profs.length) err('duplicate profession ids');
profs.forEach((p) => {
  const w = 'prof ' + p.id;
  if (!ID.test(p.id || '')) err(w + ': bad id');
  for (const k of ['id','title','desc','field','likes','workplace','physical','tasks','environment','earnings','satisfaction','demand','requirements','paths','licenseSteps','progression','firstStep','relatedIds','iscoCode','tags','sources','verified']) if (!(k in p)) err(w + ': missing ' + k);
  if (!TAGS.fields.includes(p.field)) err(w + ': bad field');
  (p.likes || []).forEach((x) => { if (!TAGS.likes.includes(x)) err(w + ': bad likes ' + x); });
  (p.workplace || []).forEach((x) => { if (!TAGS.workplace.includes(x)) err(w + ': bad workplace ' + x); });
  if (!TAGS.physical.includes(p.physical)) err(w + ': bad physical');
  if (!Array.isArray(p.tasks)) err(w + ': tasks not array'); else if (p.tasks.length && !(p.tasksSource && isUrl(p.tasksSource.url))) err(w + ': tasks without source');
  const e = p.environment || {};
  for (const k of ['indoorOutdoor','heights','noise','hazards','shifts','selfEmployedShare','whereInIsrael']) if (!(k in e)) err(w + ': environment.' + k + ' missing');
  if (!['indoor','outdoor','mixed'].includes(e.indoorOutdoor)) err(w + ': bad indoorOutdoor');
  if (typeof e.heights !== 'boolean' || typeof e.noise !== 'boolean') err(w + ': heights/noise must be boolean');
  if (!['day','evening','shifts','flexible'].includes(e.shifts)) err(w + ': bad shifts');
  if (!num(e.selfEmployedShare)) err(w + ': selfEmployedShare not number/null');
  if (e.editorial !== true) err(w + ': environment must be flagged editorial');
  const er = p.earnings || {};
  ['startMonthly','experiencedMonthly','selfEmployed','hourly'].forEach((k) => range(er[k], w + '.earnings.' + k));
  if (!num(er.averageMonthly)) err(w + ': averageMonthly not number');
  const anyPay = [er.startMonthly, er.experiencedMonthly, er.selfEmployed].some((m) => m && m.min !== null) || er.averageMonthly !== null;
  if (anyPay && (!isUrl(er.source) || !Number.isInteger(er.year) && er.year !== null || !ne(er.method))) err(w + ': earnings without source/method');
  if ((!er.startMonthly || er.startMonthly.min === null) && !er.needsCheck) err(w + ': earnings null without needsCheck');
  const s = p.satisfaction || {}; if (s.value !== null && !isUrl(s.source)) err(w + ': satisfaction must be null or sourced'); if (s.value === null && !s.needsCheck) err(w + ': satisfaction null without needsCheck');
  const d = p.demand || {}; if (!('shortageList' in d) || !('outlook' in d) || !('source' in d)) err(w + ': bad demand'); if (d.outlook && !isUrl(d.source)) err(w + ': outlook without source');
  const r = p.requirements || {}; for (const k of ['age','education','english','license']) if (!(k in r)) err(w + ': requirements.' + k + ' missing');
  if (r.age !== null && !(Number.isInteger(r.age) && isUrl(r.src))) err(w + ': requirements.age needs number + src');
  if (r.license && (!ne(r.license.he) || !ne(r.license.en) || !('issuer' in r.license) || !isUrl(r.src))) err(w + ': bad license');
  (p.paths || []).forEach((x, i) => {
    if (!PTYPE.includes(x.type)) err(w + `: path ${i} bad type`);
    if (!Array.isArray(x.courseIds) || x.courseIds.some((id) => !cids.has(id))) err(w + `: path ${i} unknown courseIds`);
    ['durationMonths','costFull','costForSoldiers'].forEach((k) => { if (!num(x[k])) err(w + `: path ${i} ${k} not number`); });
    if (!Array.isArray(x.fundedBy) || !Array.isArray(x.where) || !isUrl(x.url)) err(w + `: path ${i} bad fundedBy/where/url`);
  });
  (p.licenseSteps || []).forEach((x, i) => { if (!isUrl(x.src)) err(w + ': licence step without src ' + i); });
  if (p.progression !== null && !isUrl(p.progression.src)) err(w + ': progression without src');
  if (p.firstStep && p.firstStep.courseId && !cids.has(p.firstStep.courseId)) err(w + ': firstStep unknown course');
  (p.relatedIds || []).forEach((x) => { if (!pids.has(x)) err(w + ': related unknown ' + x); });
  if (p.iscoCode !== null && !/^\d{4}$/.test(p.iscoCode)) err(w + ': bad iscoCode');
  checkTags(p.tags, w, ['goals','needs','nowStatus']);
  if (!Array.isArray(p.sources) || !p.sources.length) err(w + ': no sources');
  (p.sources || []).forEach((x) => { if (!isUrl(x.url) || !DATE.test(x.verified)) err(w + ': bad source'); });
  if (!DATE.test(p.verified)) err(w + ': bad verified');
  walkHeEn(p, w);
});
courses.forEach((c) => { if (c.professionId !== null && !pids.has(c.professionId)) err('course ' + c.id + ': unknown professionId ' + c.professionId); (c.alsoProfessionIds || []).forEach((x) => { if (!pids.has(x)) err('course ' + c.id + ': unknown alsoProfessionId ' + x); }); });
console.log(`files: ${pfiles.join(', ')} | ${cfiles.join(', ')}`);
console.log(`professions: ${profs.length}, courses: ${courses.length}, free courses: ${courses.filter((c) => c.free).length}`);
if (warns.length) console.log('WARN (' + warns.length + '):\n  ' + warns.slice(0, 30).join('\n  '));
if (errors.length) { console.log('FAIL (' + errors.length + '):\n  ' + errors.slice(0, 60).join('\n  ')); process.exit(1); }
console.log('PASS');
