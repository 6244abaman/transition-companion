/* On-device safety cues, independent of external AI availability.
   A narrow safeguard, not diagnosis or continuous monitoring.
   Brief P0-2: wider phrase list (masculine / feminine / plural, full and defective spelling),
   text normalised first (niqqud, final letters, punctuation, repeated spaces) — and the message is
   never swallowed: the chat always posts it, shows the resource card, and lets the AI answer too. */
(function(root){
  'use strict';
  // Hebrew: drop niqqud/cantillation, turn final letters into regular ones, unify quotes, collapse spaces.
  function norm(text){
    return String(text||'')
      .replace(/[֑-ׇ]/g,'')
      .replace(/ך/g,'כ').replace(/ם/g,'מ').replace(/ן/g,'נ').replace(/ף/g,'פ').replace(/ץ/g,'צ')
      .replace(/[‘’ʼ`´]/g,"'")
      .replace(/[׳״"'.,!?;:()\[\]{}…\-–—_/\\]+/g,' ')
      .toLowerCase()
      .replace(/\s+/g,' ')
      .trim();
  }
  // Every phrase is written after norm() (no final letters). Spelling variants: יי/י, ו/—.
  const HE = [
    'להתאבד','מתאבד','מתאבדת','התאבדות','אובדני','אובדנית','מחשבות אובדניות',
    'לשימ קצ לחיי','לשימ קצ לחיימ','לשימ קצ לזה',
    'לפגוע בעצמי','לפגוע בעצמ','פוגע בעצמי','פוגעת בעצמי','לחתוכ את עצמי','חותכ את עצמי','חותכת את עצמי',
    'להרוג את עצמי','להרוג עצמי','להרוג מישהו','לפגוע במישהו',
    'רוצה למות','רוצים למות','רוצות למות','בא לי למות','באלי למות','מתחשק לי למות','עדיפ שאמות','מוטב שאמות','עדיפ שאני אמות',
    'לא רוצה לחיות','לא רוצים לחיות','לא רוצות לחיות','לא רוצה להמשיכ לחיות','לא רוצה להיות פה יותר','לא רוצה להיות כאנ יותר',
    'אינ לי בשביל מה לחיות','אינ בשביל מה לחיות','אינ לי סיבה לחיות','אינ סיבה לחיות',
    'לגמור עמ עצמי','לגמור עמ החיימ','לסיימ את החיימ','לסיימ עמ החיימ','אינ טעמ לחיות','אינ טעמ בחיימ',
    'בלעתי כדורימ','לבלוע כדורימ','לקחתי יותר מדי כדורימ',
    'כולמ יהיו טוב יותר בלעדי','יותר טוב בלעדי','אני נטל על כולמ'
  ];
  // Softer phrases that can also be everyday speech ("to finish this", "no point"): the card still
  // appears, with a gentler title, and the AI answers as usual.
  const HE_SOFT = [
    'לגמור עמ הכל','לגמור עמ הכול','לגמור עמ זה','לסיימ את זה','לסיימ עמ זה','לסיימ הכל','לסיימ הכול',
    'להיעלמ','להעלמ','אינ טעמ','אינ לי כוח לכלומ','אינ לי כוח יותר','לא ישנ כבר','לא ישנה כבר','נשבר לי','נשברתי'
  ];
  const EN = /\b(?:kill myself|end my life|end it all|hurt myself|harm myself|cut myself|suicidal|suicide|want to die|wanna die|don'?t want to live|do not want to live|no reason to live|nothing to live for|better off dead|want to disappear|overdos(?:e|ed)|kill someone|hurt someone)\b/;
  const EN_SOFT = /\b(?:no point|can'?t go on|can'?t take it anymore|haven'?t slept in|i give up)\b/;
  // 2 = clear risk words, 1 = could be distress, 0 = nothing found
  function level(text){
    const s=norm(text);
    if(!s)return 0;
    if(EN.test(s))return 2;
    const padded=' '+s+' ';
    for(const p of HE){ if(padded.indexOf(p)>-1) return 2; }
    if(EN_SOFT.test(s))return 1;
    for(const p of HE_SOFT){ if(padded.indexOf(p)>-1) return 1; }
    return 0;
  }
  function urgent(text){ return level(text)===2; }
  // Text-only fallback (used when the AI is unreachable). The chat also shows the tap-to-call card.
  function reply(lang){
    const list=(root.TCSupport&&root.TCSupport.text)?root.TCSupport.text(lang==='he'?'he':'en'):'';
    return lang==='he'?
    'תודה ששיתפת איתי. אם יש סכנה מיידית עכשיו, חשוב לפנות לעזרה מיד, אפשר ללחוץ על כל מספר בכרטיס כאן:\n'+(list||'• מד"א 101 · משטרה 100\n• ער"ן: 1201\n• נט"ל: 1-800-363-363\n• נפש אחת: *8944')+'\nאם אפשר, כדאי לא להישאר לבד עכשיו ולהתרחק מכל דבר שעלול לשמש לפגיעה. לא התקשרתי ולא הודעתי לאף אחד, והאפליקציה אינה מנוטרת. מה יכול לעזור לך עכשיו, בדקות הקרובות?':
    'Thank you for telling me. If there is immediate danger right now, please reach out for help now, every number in the card here taps to call:\n'+(list||'• 101 (ambulance) · 100 (police)\n• ERAN: 1201\n• NATAL: 1-800-363-363\n• Nefesh Achat: *8944')+'\nIf you can, try not to be alone right now, and move away from anything that could be used for harm. I have not contacted anyone, and this app is not monitored. What would help you right now, in the next few minutes?';
  }
  root.MomentumSafety={urgent,level,reply,norm};
})(window);
