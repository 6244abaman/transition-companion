/* vault-ui.js — "Encrypted backup" page (window.MomentumVault factory → pages.backup).
 * Turn on, see the recovery code once, add a fingerprint, back up / download a file,
 * restore on a new phone, resolve a conflict, delete. All crypto lives in vault-crypto.js,
 * all storage/network in vault-client.js. Nothing readable ever leaves the phone. */
(function (root) {
  'use strict';
  root.MomentumVault = function (ctx) {
    var h = ctx.h, btn = ctx.btn, tr = ctx.tr, he = ctx.he, toast = ctx.toast || function () {}, showPage = ctx.showPage;
    var Vt = root.TCVault, C = root.TCVaultCrypto;
    if (!Vt || !C) return {pages: {}, heads: {}};

    var ERR = function (e) {
      var m = (e && e.message) || '';
      var map = {
        PASSWORD_SHORT: tr('The password needs at least 10 characters.', 'הסיסמה צריכה לפחות 10 תווים.'),
        PASSWORD_WEAK: tr('That password is too easy to guess — mix letters and numbers, or use a few words.', 'הסיסמה קלה מדי לניחוש — לשלב אותיות ומספרים, או כמה מילים.'),
        NAME_INVALID: tr('The nickname needs 4–40 characters.', 'הכינוי צריך 4–40 תווים.'),
        NAME_TAKEN: tr('That nickname is taken — pick another one (it doesn\'t have to be your real name).', 'הכינוי הזה תפוס — לבחור כינוי אחר (לא חייב להיות השם האמיתי).'),
        WRONG_SECRET: tr('That didn\'t open the backup — check the password or code and try again.', 'זה לא פתח את הגיבוי — לבדוק את הסיסמה או הקוד ולנסות שוב.'),
        NOT_FOUND: tr('No backup found for that. Check the spelling, or try the recovery code.', 'לא נמצא גיבוי. לבדוק את האיות, או לנסות עם קוד השחזור.'),
        CODE_INVALID: tr('The recovery code has 26 letters and digits (no 0, O, 1, I or L).', 'לקוד השחזור יש 26 אותיות וספרות (בלי 0, O, 1, I או L).'),
        OFFLINE: tr('No connection right now — try again when you\'re online.', 'אין חיבור כרגע — לנסות שוב כשיש אינטרנט.'),
        RATE: tr('Too many tries — wait a few minutes and try again.', 'יותר מדי ניסיונות — לחכות כמה דקות ולנסות שוב.'),
        CONFLICT: tr('There\'s a newer backup from another phone.', 'יש גיבוי חדש יותר מטלפון אחר.'),
        PRF_UNSUPPORTED: tr('This phone can\'t use a fingerprint for the backup yet — the password and code still work.', 'הטלפון הזה עדיין לא תומך בטביעת אצבע לגיבוי — הסיסמה והקוד עובדים.'),
        CANCELLED: tr('Cancelled.', 'בוטל.'),
        NotAllowedError: tr('Cancelled.', 'בוטל.'),
        BAD_FILE: tr('That isn\'t a backup file from this app.', 'זה לא קובץ גיבוי של האפליקציה.'),
        NO_SERVER: tr('Online backup isn\'t switched on yet — use the encrypted file.', 'הגיבוי המקוון עוד לא הופעל — אפשר להשתמש בקובץ המוצפן.')
      };
      return map[m] || map[e && e.name] || tr('Something went wrong. Nothing was changed.', 'משהו השתבש. שום דבר לא השתנה.');
    };
    var when = function (iso) { try { return iso ? new Date(iso).toLocaleString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'}) : ''; } catch (e) { return ''; } };
    var field = function (label, input, hint) { return h('label', {class: 'plus-field vault-field'}, h('span', {}, label), input, hint || null); };
    var pwInput = function (ph) { return h('input', {type: 'password', autocomplete: 'new-password', minlength: '10', placeholder: ph || '', dir: 'ltr'}); };
    var download = function (name, text) {
      try { var b = new Blob([text], {type: 'application/json'}), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); } catch (e) {}
    };
    var reloadSoon = function () { toast(tr('Restored ✓ — reopening the app…', 'שוחזר ✓ — פותחים מחדש…')); setTimeout(function () { try { location.reload(); } catch (e) {} }, 900); };

    var root$ = null, view = 'main', busy = false, shownCode = '';
    function paint() { if (root$) root$.replaceChildren.apply(root$, screen()); }
    function go(v) { view = v; paint(); try { var pg = document.getElementById('plusPage'); if (pg && pg.classList.contains('plus-sheet')) pg.scrollTop = 0; else window.scrollTo(0, 0); } catch (e) {} }
    function run(btnEl, msgEl, fn) {
      if (busy) return; busy = true; if (btnEl) btnEl.disabled = true; if (msgEl) msgEl.textContent = tr('Working… (a few seconds — strong encryption on your phone)', 'עובד… (כמה שניות — הצפנה חזקה בטלפון שלך)');
      Promise.resolve().then(fn).then(function () { busy = false; }, function (e) { busy = false; if (btnEl) btnEl.disabled = false; if (msgEl) msgEl.textContent = ERR(e); });
    }

    // ---------- the promise, in plain words ----------
    // Only what is true today (brief P1-15): with online backup off, the copy is an encrypted file the person keeps.
    function promise() {
      var st = Vt.status(), online = !!st.server, fp = !!st.passkeySupported;
      return h('section', {class: 'plus-card vault-promise'},
        h('h2', {}, tr('Your information stays yours', 'המידע שלך נשאר שלך')),
        h('ul', {class: 'plus-list'},
          h('li', {}, tr('Everything you fill in is kept on your phone, in this browser — that\'s how the app tailors itself to you.', 'כל מה שממלאים נשמר בטלפון, בתוך הדפדפן — כך האפליקציה מותאמת אליך.')),
          online
            ? h('li', {}, tr('Before a copy leaves the phone it is locked with a password only you know. We keep a locked block with no name, phone or email — and no key, so we can\'t open it.', 'לפני שעותק יוצא מהטלפון הוא ננעל בסיסמה שרק לך ידועה. אצלנו נשמר גוש נעול בלי שם, בלי טלפון ובלי מייל — ובלי מפתח, ולכן אנחנו לא יכולים לפתוח אותו.'))
            : h('li', {}, tr('The backup is an encrypted file that you keep (in Drive, or emailed to yourself). It is locked with a password only you know; we never receive it.', 'הגיבוי הוא קובץ מוצפן שנשמר אצלך (בדרייב, או במייל לעצמך). הוא נעול בסיסמה שרק לך ידועה, ואנחנו לא מקבלים אותו.')),
          h('li', {}, online
            ? tr('New phone, or the browser was cleared? Your password' + (fp ? ', fingerprint' : '') + ' or recovery code brings everything back.', 'טלפון חדש, או שהדפדפן נמחק? הסיסמה' + (fp ? ', טביעת האצבע' : '') + ' או קוד השחזור מחזירים הכול.')
            : tr('New phone, or the browser was cleared? The backup file plus your password or recovery code brings everything back.', 'טלפון חדש, או שהדפדפן נמחק? קובץ הגיבוי יחד עם הסיסמה או קוד השחזור מחזירים הכול.')),
          online ? h('li', {}, tr('The locked copy is kept on our server on Render (USA) until you delete it here, or after 2 years without any use. Backup is optional — the app works without it.', 'העותק הנעול נשמר בשרת שלנו ב-Render (ארה״ב) עד שמוחקים אותו כאן, או אחרי שנתיים בלי שום שימוש. הגיבוי לא חובה — האפליקציה עובדת גם בלעדיו.')) : null,
          h('li', {}, tr('If both the password and the recovery code are lost, nobody can restore it — not us either. That\'s what proves it\'s really yours.', 'אם גם הסיסמה וגם קוד השחזור אבדו, אף אחד לא יכול לשחזר — גם לא אנחנו. זה בדיוק מה שמוכיח שהמידע באמת שלך.'))),
        h('p', {class: 'plus-muted vault-who'}, tr('Run by Momentum, the companion for discharged soldiers · momentum.companion.app@gmail.com · ', 'מפעיל השירות: מומנטום – המלווה לחיילים משוחררים · momentum.companion.app@gmail.com · '), h('a', {href: './legal.html', target: '_blank', rel: 'noopener'}, tr('Privacy policy', 'מדיניות הפרטיות'))));
    }

    // ---------- main ----------
    function mainScreen() {
      var s = Vt.status(), out = [h('h1', {class: 'plus-title'}, tr('Encrypted backup', 'גיבוי מוצפן'))];
      if (!s.on) {
        out.push(promise(),
          h('div', {class: 'plus-row vault-actions'},
            btn(tr('Turn on encrypted backup', 'להפעיל גיבוי מוצפן'), function () { go('setup'); }, 'plus-btn primary'),
            btn(tr('I already have a backup — restore', 'יש לי כבר גיבוי — לשחזר'), function () { go('restore'); }, 'plus-btn')));
        if (!s.server) out.push(h('p', {class: 'plus-muted'}, tr('Online backup isn\'t switched on yet, so for now the backup is an encrypted file you keep (in Drive, email to yourself…). It moves online automatically once it is.', 'הגיבוי המקוון עוד לא הופעל, אז בינתיים הגיבוי הוא קובץ מוצפן שאתה שומר (בדרייב, במייל לעצמך…). כשהוא יופעל — עוברים אליו בלחיצה.')));
        return out;
      }
      var msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      var stat = s.mode === 'server'
        ? (s.lastBackupAt ? tr('Backed up online · last: ', 'מגובה בענן · אחרון: ') + when(s.lastBackupAt) : tr('Backed up online', 'מגובה בענן'))
        : (s.lastFileAt ? tr('Encrypted file · last downloaded: ', 'קובץ מוצפן · ירד לאחרונה: ') + when(s.lastFileAt) : tr('Encrypted file — download it to keep a copy', 'קובץ מוצפן — להוריד כדי לשמור עותק'));
      out.push(h('section', {class: 'plus-card vault-status is-on'},
        h('p', {class: 'vault-badge'}, '' + tr('Backup is on', 'הגיבוי פעיל')),
        h('p', {}, stat),
        h('p', {class: 'plus-muted'}, s.passkey ? tr('Fingerprint / face unlock: on', 'פתיחה בטביעת אצבע / פנים: פעילה') : tr('Unlock with: password or recovery code', 'פתיחה עם: סיסמה או קוד שחזור'))));
      if (s.conflict) {
        out.push(h('section', {class: 'plus-card gd-urgent'},
          h('p', {}, tr('Another phone saved a newer backup. Which copy do you want to keep?', 'טלפון אחר שמר גיבוי חדש יותר. איזה עותק לשמור?')),
          h('div', {class: 'plus-row'},
            btn(tr('Keep this phone\'s copy', 'לשמור את העותק מהטלפון הזה'), function (e) { run(e.currentTarget, msg, function () { return Vt.overwriteRemote().then(function () { toast(tr('Saved ✓', 'נשמר ✓')); paint(); }); }); }, 'plus-btn'),
            btn(tr('Take the newer one', 'לקחת את החדש יותר'), function () { go('restore'); }, 'plus-btn primary'))));
      }
      var actions = [];
      if (s.mode === 'server') actions.push(btn(tr('Back up now', 'לגבות עכשיו'), function (e) { run(e.currentTarget, msg, function () { return Vt.backupNow(true).then(function () { toast(tr('Backed up ✓', 'גובה ✓')); paint(); }); }); }, 'plus-btn primary'));
      // with the online backup there is no file to keep: everything is backed up with the password (owner's choice, Dec 2026)
      if (!s.server) actions.push(btn(tr('Download encrypted file', 'להוריד קובץ מוצפן'), function (e) { run(e.currentTarget, msg, function () { return Vt.exportFile().then(function (txt) { download('momentum-backup-' + new Date().toISOString().slice(0, 10) + '.json', txt); msg.textContent = tr('Saved. Keep it somewhere safe — it opens only with your password or code.', 'נשמר. כדאי לשמור במקום בטוח — הוא נפתח רק עם הסיסמה או הקוד שלך.'); }); }); }, s.mode === 'server' ? 'plus-btn' : 'plus-btn primary'));
      if (!s.passkey && s.passkeySupported) actions.push(btn(tr('Add fingerprint / face', 'להוסיף טביעת אצבע / פנים'), function (e) { run(e.currentTarget, msg, function () { return Vt.addPasskey().then(function () { toast(tr('Fingerprint added ✓', 'טביעת אצבע נוספה ✓')); paint(); }); }); }, 'plus-btn'));
      if (s.mode === 'file' && s.server) actions.unshift(btn(tr('Move the backup online', 'להעביר את הגיבוי לענן'), function () { go('move'); }, 'plus-btn primary'));
      out.push(h('div', {class: 'plus-row vault-actions'}, actions), msg);
      out.push(h('details', {class: 'plus-details'}, h('summary', {}, tr('How it works & privacy', 'איך זה עובד ופרטיות')), promise(),
        h('p', {class: 'plus-muted'}, tr('Backed up: your profile, goals, plans, checklists, My Journey, My Path and the chat. Not backed up: AI consent (you give it again on a new phone) and anonymous usage stats.', 'מגובה: הפרופיל, המטרות, התוכניות, הרשימות, המסע שלי, המסלול שלי והשיחה. לא מגובה: ההסכמה ל-AI (נותנים אותה שוב בטלפון חדש) וסטטיסטיקות שימוש אנונימיות.'))));
      out.push(h('details', {class: 'plus-details'}, h('summary', {}, tr('Delete the backup', 'מחיקת הגיבוי')),
        h('p', {}, tr('Deletes the online copy (if any) and switches backup off on this phone. What\'s on the phone stays.', 'מוחק את העותק בענן (אם יש) ומכבה את הגיבוי בטלפון הזה. מה שבטלפון נשאר.')),
        btn(tr('Delete the backup', 'למחוק את הגיבוי'), function (e) {
          if (!confirm(tr('Delete the backup? This can\'t be undone.', 'למחוק את הגיבוי? אי אפשר לבטל.'))) return;
          run(e.currentTarget, msg, function () { return Vt.deleteRemote().then(function () { toast(tr('Backup deleted', 'הגיבוי נמחק')); go('main'); }); });
        }, 'plus-btn plus-danger')));
      return out;
    }

    // ---------- setup ----------
    function setupScreen() {
      var s = Vt.status(), online = s.server;
      var name = h('input', {type: 'text', autocomplete: 'username', maxlength: '40', placeholder: tr('e.g. dani1998', 'למשל dani1998'), dir: 'ltr'});
      var pw = pwInput(), pw2 = pwInput();
      var meter = h('small', {class: 'plus-muted', 'aria-live': 'polite'});
      pw.addEventListener('input', function () { var i = C.passwordIssue(pw.value); meter.textContent = !pw.value ? '' : i === 'SHORT' ? tr('At least 10 characters', 'לפחות 10 תווים') : i === 'WEAK' ? tr('Too easy to guess', 'קל מדי לניחוש') : tr('Strong enough ✓', 'חזקה מספיק ✓'); });
      var msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      var go$ = btn(tr('Lock & back up', 'לנעול ולגבות'), function (e) {
        if (online && !C.validName(name.value)) { msg.textContent = ERR({message: 'NAME_INVALID'}); name.focus(); return; }
        if (C.passwordIssue(pw.value) === 'SHORT') { msg.textContent = tr('The password needs at least 10 characters.', 'הסיסמה צריכה לפחות 10 תווים.'); msg.classList.add('plus-warn'); pw.focus(); return; }
        if (pw.value !== pw2.value) { msg.textContent = tr('The two passwords are different.', 'שתי הסיסמאות שונות.'); msg.classList.add('plus-warn'); pw2.focus(); return; }
        run(e.currentTarget, msg, function () {
          return Vt.create({password: pw.value, name: name.value, mode: online ? 'server' : 'file'}).then(function (r) { pw.value = pw2.value = ''; shownCode = r.code; go('code'); });
        });
      }, 'plus-btn primary');
      return [h('h1', {class: 'plus-title'}, tr('Turn on encrypted backup', 'הפעלת גיבוי מוצפן')),
        online ? field(tr('Nickname for your backup (not your real name)', 'כינוי לגיבוי (לא חייב להיות השם האמיתי)'), name, h('small', {class: 'plus-muted'}, tr('On a new phone: nickname + password find it. We never see your real name.', 'בטלפון חדש: כינוי + סיסמה מוצאים אותו. את השם האמיתי אנחנו לא רואים אף פעם.'))) : null,
        field(tr('Choose a password', 'לבחור סיסמה'), pw, meter),
        field(tr('Password again', 'שוב את הסיסמה'), pw2),
        h('p', {class: 'plus-muted'}, tr('Only you know it. We can\'t reset it — that\'s why you also get a recovery code next.', 'רק לך היא ידועה. אנחנו לא יכולים לאפס אותה — ולכן בשלב הבא יתקבל גם קוד שחזור.')),
        h('div', {class: 'plus-row'}, btn(tr('Back', 'חזרה'), function () { go('main'); }, 'plus-btn'), go$), msg];
    }

    // ---------- recovery code (shown once) ----------
    function codeScreen() {
      var code = shownCode, saved = h('input', {type: 'checkbox'});
      var next = btn(tr('Continue', 'להמשיך'), function () {
        if (!saved.checked) { toast(tr('Please confirm you saved the code first.', 'קודם לאשר ששמרת את הקוד.')); return; }
        shownCode = ''; go(Vt.status().passkeySupported && !Vt.status().passkey ? 'passkey' : (Vt.status().mode === 'file' ? 'file' : 'done'));
      }, 'plus-btn primary');
      return [h('h1', {class: 'plus-title'}, tr('Your recovery code', 'קוד השחזור שלך')),
        h('p', {}, tr('If you ever forget the password, this code brings everything back. It is shown only now.', 'אם הסיסמה תישכח פעם, הקוד הזה מחזיר הכול. הוא מוצג רק עכשיו.')),
        h('p', {class: 'vault-code', dir: 'ltr', 'aria-label': code.split('').join(' ')}, code),
        h('div', {class: 'plus-row'},
          btn(tr('Copy', 'העתקה'), function () { try { navigator.clipboard.writeText(code).then(function () { toast(tr('Copied ✓', 'הועתק ✓')); }); } catch (e) {} }, 'plus-btn'),
          btn(tr('Print', 'הדפסה'), function () { try { var w = window.open('', '_blank', 'noopener=no,width=480,height=360'); if (!w) { toast(tr('Printing was blocked — copy the code instead.', 'ההדפסה נחסמה — אפשר להעתיק את הקוד.')); return; } var d = w.document; d.title = tr('Recovery code', 'קוד שחזור'); var pEl = d.createElement('p'); pEl.style.font = '24px monospace'; pEl.style.direction = 'ltr'; pEl.textContent = code; var t = d.createElement('p'); t.textContent = tr('Momentum recovery code — keep it away from this phone.', 'קוד שחזור – מומנטום. לשמור הרחק מהטלפון הזה.'); d.body.append(t, pEl); w.focus(); w.print(); } catch (e) {} }, 'plus-btn'),
          Vt.status().server ? null : btn(tr('Save as a file', 'לשמור כקובץ'), function () { if (!window.confirm(tr('A text file with the code will stay in Downloads. On a shared computer, prefer Copy or Print. Save the file anyway?', 'קובץ טקסט עם הקוד יישאר בתיקיית ההורדות. במחשב משותף עדיף להעתיק או להדפיס. לשמור קובץ בכל זאת?'))) return; download('momentum-recovery-code.txt', tr('Momentum recovery code: ', 'קוד שחזור – מומנטום: ') + code + '\n'); }, 'plus-btn')),
        h('p', {class: 'plus-warn'}, tr('Keep it away from the phone too (a photo in another account, a note at home). Without the password AND this code, nobody can restore your backup — not us either.', 'כדאי לשמור אותו גם מחוץ לטלפון (צילום בחשבון אחר, פתק בבית). בלי הסיסמה וגם בלי הקוד, אף אחד לא יוכל לשחזר — גם לא אנחנו.')),
        h('label', {class: 'vault-check'}, saved, ' ', tr('I saved the recovery code', 'שמרתי את קוד השחזור')),
        h('div', {class: 'plus-row'}, next)];
    }

    // ---------- optional fingerprint ----------
    function passkeyScreen() {
      var msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      var after = function () { go(Vt.status().mode === 'file' ? 'file' : 'done'); };
      return [h('h1', {class: 'plus-title'}, tr('Unlock with your fingerprint?', 'לפתוח בטביעת אצבע?')),
        h('p', {}, tr('Next time — even on a new phone signed in to the same Google / Apple account — a fingerprint or face brings everything back, no typing.', 'בפעם הבאה — גם בטלפון חדש עם אותו חשבון גוגל / אפל — טביעת אצבע או פנים מחזירות הכול, בלי להקליד.')),
        h('div', {class: 'plus-row'},
          btn(tr('Add fingerprint / face', 'להוסיף טביעת אצבע / פנים'), function (e) { run(e.currentTarget, msg, function () { return Vt.addPasskey().then(function () { toast(tr('Fingerprint added ✓', 'טביעת אצבע נוספה ✓')); after(); }); }); }, 'plus-btn primary'),
          btn(tr('Not now', 'לא עכשיו'), after, 'plus-btn')), msg];
    }

    // ---------- file mode: download right away ----------
    function fileScreen() {
      var msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      return [h('h1', {class: 'plus-title'}, tr('Save your encrypted file', 'לשמור את הקובץ המוצפן')),
        h('p', {}, tr('Save it somewhere that isn\'t only this phone — Google Drive, iCloud, or email it to yourself. It opens only with your password, fingerprint or recovery code.', 'לשמור במקום שהוא לא רק הטלפון הזה — גוגל דרייב, iCloud, או לשלוח לעצמך במייל. הוא נפתח רק עם הסיסמה, טביעת האצבע או קוד השחזור.')),
        h('div', {class: 'plus-row'},
          btn(tr('Download the file', 'להוריד את הקובץ'), function (e) { run(e.currentTarget, msg, function () { return Vt.exportFile().then(function (txt) { download('momentum-backup-' + new Date().toISOString().slice(0, 10) + '.json', txt); go('done'); }); }); }, 'plus-btn primary')), msg];
    }
    function doneScreen() {
      return [h('h1', {class: 'plus-title'}, tr('You\'re backed up', 'יש גיבוי')),
        h('p', {}, Vt.status().mode === 'server' ? tr('From now on the app backs up quietly by itself whenever something changes.', 'מעכשיו האפליקציה מגבה לבד, בשקט, בכל פעם שמשהו משתנה.') : tr('Download a fresh file from time to time (we\'ll remind you on this page).', 'כדאי להוריד קובץ מעודכן מדי פעם (העמוד הזה יזכיר).')),
        h('div', {class: 'plus-row'}, btn(tr('Done', 'סיום'), function () { go('main'); }, 'plus-btn primary'))];
    }

    // ---------- move a file backup online ----------
    function moveScreen() {
      var name = h('input', {type: 'text', maxlength: '40', placeholder: tr('e.g. dani1998', 'למשל dani1998'), dir: 'ltr'}), msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      return [h('h1', {class: 'plus-title'}, tr('Move the backup online', 'להעביר את הגיבוי לענן')),
        field(tr('Nickname for your backup (not your real name)', 'כינוי לגיבוי (לא חייב להיות השם האמיתי)'), name),
        h('p', {class: 'plus-muted'}, tr('Same password and recovery code as before.', 'אותה סיסמה ואותו קוד שחזור כמו קודם.')),
        h('div', {class: 'plus-row'}, btn(tr('Back', 'חזרה'), function () { go('main'); }, 'plus-btn'),
          btn(tr('Move online', 'להעביר לענן'), function (e) { run(e.currentTarget, msg, function () { return Vt.moveToServer(name.value).then(function () { toast(tr('Online ✓', 'בענן ✓')); go('main'); }); }); }, 'plus-btn primary')), msg];
    }

    // ---------- restore ----------
    function restoreScreen() {
      var s = Vt.status(), msg = h('p', {class: 'plus-muted', 'aria-live': 'polite'}), out = [h('h1', {class: 'plus-title'}, tr('Restore my information', 'שחזור המידע שלי'))];
      if (Vt.snapshot && Object.keys(Vt.snapshot().keys).length) out.push(h('p', {class: 'plus-warn'}, tr('Restoring replaces what\'s on this phone now with the backup.', 'השחזור מחליף את מה שיש עכשיו בטלפון הזה בגיבוי.')));
      if (s.server && s.passkeySupported) out.push(h('section', {class: 'plus-card'},
        h('h2', {}, tr('Fingerprint / face', 'טביעת אצבע / פנים')),
        btn(tr('Restore with fingerprint', 'לשחזר בטביעת אצבע'), function (e) { run(e.currentTarget, msg, function () { return Vt.restoreByPasskey().then(reloadSoon); }); }, 'plus-btn primary')));
      if (s.server) {
        var nm = h('input', {type: 'text', autocomplete: 'username', maxlength: '40', dir: 'ltr'}), pw = h('input', {type: 'password', autocomplete: 'current-password', dir: 'ltr'});
        out.push(h('section', {class: 'plus-card'}, h('h2', {}, tr('Nickname + password', 'כינוי + סיסמה')),
          field(tr('Nickname', 'כינוי'), nm), field(tr('Password', 'סיסמה'), pw),
          btn(tr('Restore', 'לשחזר'), function (e) { run(e.currentTarget, msg, function () { return Vt.restoreByName(nm.value, pw.value).then(reloadSoon); }); }, 'plus-btn primary')));
        var code = h('input', {type: 'text', autocomplete: 'off', maxlength: '40', dir: 'ltr', placeholder: 'XXXXXX-XXXXX-XXXXX-XXXXX-XXXXX'});
        out.push(h('section', {class: 'plus-card'}, h('h2', {}, tr('Forgot the password? Recovery code', 'שכחת סיסמה? קוד שחזור')),
          field(tr('Recovery code', 'קוד שחזור'), code),
          btn(tr('Restore', 'לשחזר'), function (e) { run(e.currentTarget, msg, function () { return Vt.restoreByCode(code.value).then(reloadSoon); }); }, 'plus-btn')));
      }
      // from a file: the main way only when there is no online backup; otherwise folded, for an old file someone may still have
      var file = h('input', {type: 'file', accept: '.json,application/json'}), secret = h('input', {type: 'password', dir: 'ltr', placeholder: tr('Password or recovery code', 'סיסמה או קוד שחזור')});
      out.push(h(s.server ? 'details' : 'section', {class: s.server ? 'plus-details vault-oldfile' : 'plus-card'}, s.server ? h('summary', {}, tr('Have an old backup file?', 'יש לך קובץ גיבוי ישן?')) : h('h2', {}, tr('From an encrypted file', 'מקובץ מוצפן')),
        field(tr('Backup file', 'קובץ הגיבוי'), file), field(tr('Password or recovery code', 'סיסמה או קוד שחזור'), secret),
        btn(tr('Restore from file', 'לשחזר מהקובץ'), function (e) {
          var f = file.files && file.files[0]; if (!f) { msg.textContent = tr('Choose the backup file first.', 'קודם לבחור את קובץ הגיבוי.'); return; }
          run(e.currentTarget, msg, function () { return f.text().then(function (txt) { var v = secret.value; return Vt.restoreFromFile(txt, C.validCode(v) ? 'rc' : 'pw', v); }).then(reloadSoon); });
        }, 'plus-btn')));
      out.push(msg, h('div', {class: 'plus-row'}, btn(tr('Back', 'חזרה'), function () { go('main'); }, 'plus-link')));
      return out;
    }

    function screen() {
      return ({main: mainScreen, setup: setupScreen, code: codeScreen, passkey: passkeyScreen, file: fileScreen, done: doneScreen, move: moveScreen, restore: restoreScreen}[view] || mainScreen)();
    }
    function page() { view = 'main'; root$ = h('div', {class: 'vault'}); paint(); return root$; }
    function restorePage() { view = 'restore'; root$ = h('div', {class: 'vault'}); paint(); return root$; }

    return {pages: {backup: page, restore: restorePage},
      heads: {backup: {icon: 'shield', title: ['Encrypted backup', 'גיבוי מוצפן']}, restore: {icon: 'shield', title: ['Restore my information', 'שחזור המידע שלי']}}};
  };
})(typeof window !== 'undefined' ? window : globalThis);
