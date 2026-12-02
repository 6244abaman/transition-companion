/* All provider-bound requests go through request(). Consent is device/browser local. */
(function(root){
  'use strict';
  const KEY='momentum-ai-consent-v2', VERSION='messages-context-v2';
  let memory=null, volatile=false, pending=null, generation=0;
  const active=new Set();
  const lang=()=>document.documentElement.lang==='he'?'he':'en';
  const copy=(en,he,l=lang())=>l==='he'?he:en;
  function read(){if(volatile)return memory;try{return JSON.parse(root.localStorage.getItem(KEY)||'null');}catch{return memory;}}
  function write(value){memory=value;try{root.localStorage.setItem(KEY,JSON.stringify(value));volatile=false;}catch{volatile=true;/* Session-only consent if storage is unavailable. */}}
  function scope(){
    const p=root.MomentumJourney?.read().privacy;
    return VERSION+':'+(p?.shareWithAI?Object.keys(p).filter(k=>k!=='shareWithAI'&&p[k]===true).sort().join(','):'no-profile');
  }
  function identity(destination,provider){return JSON.stringify([destination,provider,scope()]);}
  function valid(id){const s=read();return s?.status==='granted'&&s.identity===id;}
  function canceled(sent=false){const e=new Error('External AI sharing stopped');e.canceled=true;e.sent=sent;return e;}
  function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
  function dialog(title,l){
    const d=node('dialog');d.dir=l==='he'?'rtl':'ltr';d.style='width:min(640px,92vw);max-height:85dvh;overflow:auto;border:1px solid #aac4c7;border-radius:16px;padding:22px;color:#183d39';
    const h=node('h2',title);h.id='ai-consent-title';d.setAttribute('aria-labelledby',h.id);d.append(h);return d;
  }
  function stop(){generation++;for(const c of active)c.abort();active.clear();if(pending)pending.cancel();}
  function withdraw(){try{if(root.MomentumStats)root.MomentumStats.track('ai_consent','withdrawn');}catch(_){}stop();write({status:'withdrawn',at:new Date().toISOString()});document.getElementById('ai-consent-reminder')?.remove();}
  root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){memory=null;volatile=false;stop();}});
  // who runs the service, where the data goes and for how long, that it's optional, and where to read more (privacy notice)
  function notice(l){
    const p=node('p',copy('It goes through our server on Render (USA) to Anthropic (USA), which usually deletes it within 30 days. Using AI is optional: the rest of the app works without it. Run by Momentum, the companion for discharged soldiers · momentum.companion.app@gmail.com · ','המידע עובר דרך השרת שלנו ב-Render (ארה״ב) אל Anthropic (ארה״ב), שמוחקת אותו בדרך כלל תוך 30 יום. השימוש ב-AI לא חובה: כל שאר האפליקציה עובדת בלעדיו. מפעיל השירות: מומנטום – המלווה לחיילים משוחררים · momentum.companion.app@gmail.com · ',l));
    const a=node('a',copy('Privacy policy','מדיניות הפרטיות',l));a.href='./legal.html';a.target='_blank';a.rel='noopener';p.append(a);return p;
  }
  async function ensure(destination,provider,l,interactive){
    const id=identity(destination,provider);if(valid(id))return id;
    if(!interactive||pending)throw canceled();
    const d=dialog(copy('External AI consent','הסכמה לשימוש ב-AI חיצוני',l),l);
    d.append(node('p',copy('To answer you, your message and the relevant context are sent to an external AI provider: ','כדי לענות, ההודעה שלך וההקשר הרלוונטי נשלחים לספק AI חיצוני: ',l)+provider),node('p',copy('What is sent: your recent chat messages, the app\'s own instructions, and basic background from the sign-up questions (how to address you, service type, months served, discharge month and groups you marked) so you are not asked again — never your name or town. If you use the CV writer or interview practice, what you typed there is sent too (never your name, phone or email). Your goals, strengths profile and the app\'s benefit matching (without your town) are sent only if you turn on sharing in My Journey. Nothing is sent before you agree here, and the same applies to any automatic request the app makes in the background.','מה נשלח: ההודעות האחרונות שלך בצ\'אט, ההנחיות של האפליקציה, ופרטי רקע בסיסיים מהשאלון (לשון הפנייה, סוג השירות, חודשי השירות, חודש השחרור והקבוצות שסימנת) כדי לא לשאול שוב – בלי שם ובלי יישוב. בכתיבת קורות חיים או באימון לראיון נשלח גם מה שכתבת שם (אף פעם לא שם, טלפון או מייל). המטרות, פרופיל החוזקות והתאמת ההטבות של האפליקציה (בלי היישוב) נשלחים רק אם מפעילים שיתוף ב״המסע שלי״. שום דבר לא נשלח לפני אישור כאן, וזה חל גם על בקשה אוטומטית שהאפליקציה עושה ברקע.',l)),node('p',copy('Consent stays active in this browser until you withdraw it in Settings. We ask again if the provider or data-sharing scope changes.','ההסכמה נשמרת בדפדפן זה עד לביטולה בהגדרות. נבקש שוב אם הספק או היקף השיתוף ישתנו.',l)),notice(l));
    return new Promise((resolve,reject)=>{
      const focus=document.activeElement;let settled=false;
      const finish=ok=>{if(settled)return;settled=true;pending=null;d.close();d.remove();focus?.focus({preventScroll: true});if(ok)resolve(id);else reject(canceled());};
      const g=(root.MomentumUserGender&&root.MomentumUserGender())||'';const agree=node('button',copy('Agree and continue',g==='f'?'אני מסכימה – להמשיך':g==='m'?'אני מסכים – להמשיך':'אני מסכים/ה – להמשיך',l));agree.id='ai-approve';agree.type='button';agree.onclick=()=>{if(identity(destination,provider)!==id){finish(false);return;}try{if(root.MomentumStats)root.MomentumStats.track('ai_consent','granted');}catch(_){}write({status:'granted',identity:id,provider,destination,scope:scope(),count:0,lastMessageId:null,at:new Date().toISOString()});finish(true);};
      const cancel=node('button',copy('Cancel','ביטול',l));cancel.id='ai-cancel';cancel.type='button';cancel.onclick=()=>{try{if(root.MomentumStats)root.MomentumStats.track('ai_consent','declined');}catch(_){}write({status:'declined'});finish(false);};
      d.oncancel=e=>{e.preventDefault();cancel.click();};pending={cancel:()=>finish(false)};
      const choices = node('div');
      choices.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:12px;margin-block-start:18px';
      for (const choice of [agree, cancel]) {
        choice.style.cssText = 'width:auto;max-width:100%;min-height:44px;padding:8px 16px;border:2px solid #376164;border-radius:8px;background:#fff;color:#183d39;font:inherit;cursor:pointer';
        choices.append(choice);
      }
      d.append(choices);document.body.append(d);d.showModal();cancel.focus({preventScroll: true});
    });
  }
  function settings(l=lang()){
    if(document.getElementById('ai-consent-settings'))return;
    const d=dialog(copy('Settings, external AI consent','הגדרות, הסכמה ל-AI חיצוני',l),l);d.id='ai-consent-settings';
    const status=node('p',read()?.status==='granted'?copy('Consent is active.','ההסכמה פעילה.',l):copy('Consent is not active.','ההסכמה אינה פעילה.',l));
    const explanation=node('p',copy('Withdrawing consent stops future sharing of messages and context, including background requests. It does not undo previous transfers.','ביטול ההסכמה מפסיק שיתוף עתידי של הודעות והקשר, כולל בקשות ברקע. הוא אינו מבטל העברות שכבר בוצעו.',l));
    const button=node('button',copy('Withdraw consent','ביטול הסכמה',l));button.id='ai-withdraw';button.type='button';button.onclick=()=>{withdraw();status.textContent=copy('Consent withdrawn. Future sharing has stopped.','ההסכמה בוטלה. השיתוף העתידי הופסק.',l);status.setAttribute('role','status');button.disabled=true;};
    const close=node('button',copy('Close','סגירה',l));close.type='button';const focus=document.activeElement;const finish=()=>{d.close();d.remove();focus?.focus({preventScroll: true});};close.onclick=finish;d.oncancel=e=>{e.preventDefault();finish();};
    const x=node('button','✕');x.type='button';x.className='ai-dialog-x';x.setAttribute('aria-label',copy('Close','סגירה',l));x.onclick=finish;
    d.prepend(x);d.append(status,explanation,button,close);document.body.append(d);d.showModal();button.focus({preventScroll: true});
  }
  function reminder(l){
    document.getElementById('ai-consent-reminder')?.remove();
    const n=node('aside');n.id='ai-consent-reminder';n.setAttribute('role','status');n.setAttribute('aria-live','polite');n.dir=l==='he'?'rtl':'ltr';n.style='padding:12px;margin:10px;border:1px solid #aac4c7;border-radius:10px';
    n.append(node('p',copy('This conversation uses an external AI provider. You can withdraw your consent and stop sharing at any time in Settings.','השיחה משתמשת בספק AI חיצוני. אפשר לבטל את ההסכמה ולהפסיק את השיתוף בכל עת בהגדרות.',l)));
    const link=node('a',copy('Manage consent','ניהול הסכמה',l));link.href='#ai-consent-settings';link.onclick=e=>{e.preventDefault();settings(l);};n.append(link);
    (document.getElementById('thread')||document.body).append(n);
  }
  async function request(payload,destination,l=lang(),options={}){
    const provider=options.provider||'Anthropic (Claude)';
    const start=generation;
    const id=await ensure(destination,provider,l,options.interactive===true);
    // Check again immediately before dispatch: withdrawal or scope changes while awaiting consent block it.
    if(start!==generation||!valid(id)||id!==identity(destination,provider))throw canceled();
    const controller=new AbortController();active.add(controller);let sent=false;
    // a free Render service can take 30–60 s to wake, and long letters take longer — wait up to 90 s (brief P1-13)
    const timer=setTimeout(()=>controller.abort(),90000);
    try{
      const result=root.fetch(destination,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});sent=true;
      if(options.userMessageId){const s=read();if(s.lastMessageId!==options.userMessageId){s.lastMessageId=options.userMessageId;s.count=(s.count||0)+1;write(s);if(s.count%100===0)reminder(l);}}
      const response=await result;
      if(start!==generation||!valid(id))throw canceled(true);
      return response;
    }catch(e){if(start!==generation||!valid(id))throw canceled(sent);throw e;}
    finally{clearTimeout(timer);active.delete(controller);}
  }
  function mount(){
    const bar=document.querySelector('.bar');if(!bar)return;
    const button=node('button');button.type='button';button.id='btnAIConsentSettings';button.className='chip';button.onclick=()=>{try{if(root.MomentumPlus&&root.MomentumPlus.showPage){root.MomentumPlus.showPage('help');return;}}catch(_){}settings();};bar.append(button);
    const update=()=>{button.textContent=copy('Settings','הגדרות');};update();
    new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  // ask before the first question (testers, Dec 2026): the same dialog, shown when the chat opens, not mid-question
  const DEFAULT_PROVIDER='Anthropic (Claude)';
  function ask(destination,l=lang(),provider=DEFAULT_PROVIDER){return ensure(destination,provider,l,true);}
  function isGranted(destination,provider=DEFAULT_PROVIDER){return valid(identity(destination,provider));}
  root.MomentumAIConsent={request,withdraw,settings,read,scope,ask,isGranted};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})(window);
