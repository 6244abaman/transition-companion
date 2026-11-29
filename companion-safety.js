/* On-device safety cues, independent of external AI availability.
   A narrow safeguard, not diagnosis or continuous monitoring. */
(function(root){
  'use strict';
  function urgent(text){
    // iPhone keyboards type curly apostrophes; normalize them before matching.
    const s=String(text||'').replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g,"'").toLowerCase();
    return /\b(?:kill myself|end my life|hurt myself|harm myself|suicidal|want to die|planning suicide|overdos(?:e|ed)|kill someone|hurt someone)\b/.test(s)||
      /(?:להתאבד|לשים קץ לחיי|לפגוע בעצמי|להרוג את עצמי|רוצה למות|אובדני|אובדנית|בלעתי כדורים|לפגוע במישהו)/.test(s);
  }
  function reply(lang){return lang==='he'?
    'תודה ששיתפת איתי. אם יש סכנה מיידית עכשיו, חשוב לפנות לעזרה מיד:\n• מד"א 101 · משטרה 100\n• ער"ן, קו חירום 24/7, חינם ואנונימי: 1201\n• נט"ל, קו חם: 1-800-363-363\n• נפש אחת: *8944\nאם אפשר, כדאי לא להישאר לבד עכשיו ולהתרחק מכל דבר שעלול לשמש לפגיעה. אפשר גם לפתוח כאן את אפשרויות העזרה האנושית. לא התקשרתי ולא הודעתי לאף אחד, והיישום אינו מנוטר. מה יכול לעזור לך עכשיו, בדקות הקרובות?':
    'Thank you for telling me. If there is immediate danger right now, please reach out for help now:\n• Emergency services: 101 (ambulance) · 100 (police)\n• ERAN emotional first aid, 24/7, free and anonymous: 1201\n• NATAL helpline: 1-800-363-363\n• Nefesh Achat: *8944\nIf you can, try not to be alone right now, and move away from anything that could be used for harm. You can also open human support here. I have not contacted anyone, and this app is not monitored. What would help you right now, in the next few minutes?';}
  root.MomentumSafety={urgent,reply};
})(window);
