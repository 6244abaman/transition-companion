/* One source for every emergency and support number in the app (brief P0-2 / P0-3).
   Every screen (chat drawer, crisis card, distress page, contacts, Personal tab) reads from here,
   so a number is fixed in one place only. Verified 2 Dec 2026 against the official pages listed in url. */
(function (root) {
  'use strict';
  var LINES = [
    {id: 'eran', group: 'support', tel: '1201', url: 'https://www.eran.org.il/',
      he: 'ער"ן, עזרה ראשונה נפשית', en: 'ERAN, emotional first aid',
      noteHe: '24/7, חינם ואנונימי. יש גם צ\'אט באתר.', noteEn: '24/7, free and anonymous. There is also a chat on the site.'},
    {id: 'natal', group: 'support', tel: '1-800-363-363', url: 'https://www.natal.org.il/',
      he: 'נט"ל, קו סיוע לטראומה', en: 'NATAL, trauma helpline',
      noteHe: 'קו חינמי לנפגעי טראומה על רקע לאומי.', noteEn: 'Free line for trauma related to national events.'},
    {id: 'nefesh', group: 'support', tel: '*8944', url: '',
      he: '"נפש אחת", קו תמיכה ללוחמים ומשוחררים', en: '"Nefesh Achat", support line for veterans',
      noteHe: '24/7, של משרד הביטחון בשיתוף נט"ל.', noteEn: '24/7, by the Defense Ministry with NATAL.'},
    {id: 'mda', group: 'emergency', tel: '101', url: '',
      he: 'מד"א', en: 'Magen David Adom', noteHe: 'סכנה מיידית לך או למישהו אחר.', noteEn: 'Immediate danger to you or someone else.'},
    {id: 'police', group: 'emergency', tel: '100', url: '',
      he: 'משטרה', en: 'Police', noteHe: 'מצב חירום או סכנה.', noteEn: 'An emergency or danger.'}
  ];
  // Defense Ministry Rehabilitation Division: recognition request, incl. the fast ("green") track for post-trauma.
  var REHAB = {
    he: 'אגף השיקום, משרד הביטחון', en: 'Rehabilitation Division, Ministry of Defense',
    noteHe: 'טיפול ותמיכה למי שנפגע בגוף או בנפש במהלך השירות. אפשר להגיש בקשת הכרה, וגם במסלול המהיר למתמודדים עם פוסט-טראומה.',
    noteEn: 'Care and support for anyone injured in body or mind during service. You can apply for recognition, including the fast track for post-trauma.',
    url: 'https://shikum.mod.gov.il/',
    fastUrl: 'https://shikum.mod.gov.il/recognition/request/fast',
    fastHe: 'בקשת הכרה במסלול המהיר', fastEn: 'Apply on the fast track'
  };

  // tel: link that keeps * and # (iOS needs them encoded)
  function href(tel) {
    return 'tel:' + String(tel || '').replace(/[^\d*#+]/g, '').replace(/\*/g, '%2A').replace(/#/g, '%23');
  }
  // a number shown left-to-right inside Hebrew text, so *8944 never turns into 8944*
  function num(tel) {
    var b = document.createElement('bdi');
    b.setAttribute('dir', 'ltr');
    b.textContent = tel;
    return b;
  }
  function byId(id) { for (var i = 0; i < LINES.length; i++) if (LINES[i].id === id) return LINES[i]; return null; }
  function name(l, lang) { return lang === 'en' ? l.en : l.he; }
  function note(l, lang) { return lang === 'en' ? l.noteEn : l.noteHe; }

  // Plain-text version (for places that can only show text, e.g. the model's own reply)
  function text(lang) {
    var en = lang === 'en';
    return LINES.map(function (l) { return '• ' + name(l, lang) + ': ' + l.tel; }).join('\n') +
      '\n• ' + (en ? REHAB.en + ': ' : REHAB.he + ': ') + REHAB.url.replace(/^https:\/\//, '').replace(/\/$/, '');
  }

  // Resource card shown right inside the conversation (all numbers tap to call)
  function card(lang, opts) {
    opts = opts || {};
    var en = lang === 'en';
    var box = document.createElement('div');
    box.className = 'support-card';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', en ? 'People you can talk to now' : 'אנשים שאפשר לדבר איתם עכשיו');
    var h = document.createElement('p');
    h.className = 'support-card-h';
    h.textContent = opts.title || (en ? 'You can talk to a person right now, free:' : 'אפשר לדבר עם אדם עכשיו, בחינם:');
    box.appendChild(h);
    var ul = document.createElement('ul');
    LINES.forEach(function (l) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.className = 'support-card-call' + (l.group === 'emergency' ? ' is-emergency' : '');
      a.href = href(l.tel);
      a.setAttribute('data-no-track', '');
      var b = document.createElement('b'); b.textContent = name(l, lang);
      a.appendChild(b);
      a.appendChild(num(l.tel));
      li.appendChild(a);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    var r = document.createElement('p');
    r.className = 'support-card-rehab';
    var ra = document.createElement('a');
    ra.href = REHAB.fastUrl; ra.target = '_blank'; ra.rel = 'noopener'; ra.setAttribute('data-no-track', '');
    ra.textContent = en ? REHAB.en + ': ' + REHAB.fastEn + ' ↗' : REHAB.he + ': ' + REHAB.fastHe + ' ↗';
    r.appendChild(ra);
    box.appendChild(r);
    if (opts.more) {
      var m = document.createElement('button');
      m.type = 'button'; m.className = 'support-card-more';
      m.textContent = en ? 'All the ways to get help' : 'כל אפשרויות העזרה';
      m.addEventListener('click', opts.more);
      box.appendChild(m);
    }
    return box;
  }

  root.TCSupport = {lines: LINES, rehab: REHAB, href: href, num: num, byId: byId, name: name, note: note, text: text, card: card};
})(window);
